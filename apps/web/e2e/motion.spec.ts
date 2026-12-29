import { expect, type Locator, type Page, test } from '@playwright/test';

// Buttons answer a press, and motion stops when the device asks for less of it (#233).

const ready = async (page: Page) => {
  await page.goto('/itbs');
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};

/** Every transition duration in use on the page. */
const durations = (page: Page) =>
  page.evaluate(() => [
    ...new Set(
      [...document.querySelectorAll('*')].flatMap((el) =>
        ['', '::before', '::after', '::details-content'].map(
          (p) => getComputedStyle(el, p).transitionDuration,
        ),
      ),
    ),
  ]);

/** Records how the page is asked to scroll: the behaviour itself is over too fast to catch. */
const recordScrolls = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { scrolls: unknown[] };
    w.scrolls = [];
    const real = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (arg) {
      w.scrolls.push(typeof arg === 'object' ? arg.behavior : undefined);
      real.call(this, arg);
    };
  });
const scrolls = (page: Page) =>
  page.evaluate(() => (window as unknown as { scrolls: unknown[] }).scrolls);

const startTour = (page: Page) => page.getByRole('button', { name: /Nghe thuyết minh/ }).click();

for (const [name, group, button] of [
  ['a button', undefined, 'Mục lục'],
  ['a toggle on a card', 'Xem gối khi chạy', 'Xuống dốc'],
  ['a toggle on the stage', 'Góc nhìn', 'Hông'],
] as const) {
  test(`${name} eases its colours and gives way while it is pressed`, async ({ page }) => {
    await ready(page);
    const area = group ? page.getByRole('group', { name: group }) : page;
    const target = area.getByRole('button', { name: button, exact: true });
    await target.scrollIntoViewIfNeeded();
    await expect(target).toHaveCSS('transition-property', /background-color/);
    await expect(target).toHaveCSS('transition-duration', /^0\.12s(, 0\.12s)*$/);
    await expect(target).toHaveCSS('scale', 'none');
    await target.hover();
    await page.mouse.down();
    await expect(target).toHaveCSS('scale', '0.97');
    await page.mouse.up();
    await expect(target).toHaveCSS('scale', 'none');
  });
}

test('starting the narration scrolls smoothly', async ({ page }) => {
  await recordScrolls(page);
  await ready(page);
  await startTour(page);
  await expect.poll(() => scrolls(page)).toEqual(['smooth']);
});

test('switching the look changes every colour at once', async ({ page }) => {
  await ready(page);
  for (const look of ['đêm', 'sáng']) {
    const fading = await page
      .getByRole('banner')
      .getByRole('button', { name: `Giao diện ${look}`, exact: true })
      .evaluate((el: HTMLElement) => {
        // In one task: a colour that starts to fade does so before the next frame.
        el.click();
        return document.getAnimations().filter((a) => a instanceof CSSTransition).length;
      });
    expect(fading).toBe(0);
  }
  // The hold is over: a press still eases.
  await expect(page.getByRole('button', { name: 'Mục lục' })).toHaveCSS(
    'transition-duration',
    /0\.12s/,
  );
});

/** Clicks an element and returns the transitions it starts: "<element> <property> <ms>". */
const easedBy = (target: Locator) =>
  target.evaluate(async (el: HTMLElement) => {
    // A transition cut short by the next one takes less time: let the earlier ones end.
    const own = () => document.getAnimations().filter((a) => a instanceof CSSTransition);
    await Promise.allSettled(own().map((a) => a.finished));
    el.click();
    // React renders right after the click.
    await new Promise(requestAnimationFrame);
    return own().map((a) => {
      const on = (a.effect as KeyframeEffect).target;
      const what = on?.classList.contains('popover-panel') ? 'panel' : on?.tagName;
      return `${what} ${a.transitionProperty} ${a.effect?.getTiming().duration}`;
    });
  });

// A short page has the same folds and no 3D scene, so its frames are quick on CI too.
const fold = (page: Page) => page.locator('section[aria-labelledby="sources"] > details');

/**
 * Clicks an element and returns the height of the fold: before, in the same task, then frame by
 * frame until well after the end. `getAnimations()` does not list what `::details-content` does.
 */
const foldHeights = async (page: Page, click: Locator) =>
  click.evaluate(
    async (el: HTMLElement, details) => {
      const height = () => details?.getBoundingClientRect().height ?? 0;
      const before = height();
      el.click();
      const atOnce = height();
      const later: number[] = [];
      const start = performance.now();
      for (let i = 0; i < 5 || performance.now() - start < 500; i++) {
        await new Promise(requestAnimationFrame);
        later.push(height());
      }
      const end = later.at(-1) ?? 0;
      const [low, high] = [Math.min(before, end), Math.max(before, end)];
      return {
        before,
        atOnce,
        end,
        between: later.filter((h) => h > low + 1 && h < high - 1).length,
      };
    },
    await fold(page).elementHandle(),
  );

test('a fold eases open and closed, and its arrow turns with it (#235)', async ({ page }) => {
  await page.goto('/achilles', { waitUntil: 'networkidle' });
  const summary = fold(page).locator('summary');
  const list = fold(page).locator('ol');
  const opening = await foldHeights(page, summary);
  expect(opening.end).toBeGreaterThan(opening.before + 100);
  expect(opening.between).toBeGreaterThan(0);
  await expect(list).toBeVisible();
  const closing = await foldHeights(page, summary);
  expect(closing.end).toBe(opening.before);
  expect(closing.between).toBeGreaterThan(0);
  await expect(list).toBeHidden();
  expect(await easedBy(summary)).toContain('SPAN rotate 200');
});

test('a link into a fold opens it at once and lands on its target (#235)', async ({ page }) => {
  await page.goto('/achilles', { waitUntil: 'networkidle' });
  const summary = fold(page).locator('summary');
  const link = page.locator('main sup a').last();
  const target = page.locator(`li${await link.getAttribute('href')}`);
  const first = await foldHeights(page, link);
  expect(first.end).toBeGreaterThan(first.before + 100);
  expect(first.atOnce).toBe(first.end);
  await expect(target).toBeInViewport({ ratio: 1 });

  // The same while the fold is still easing open.
  await foldHeights(page, summary);
  await summary.evaluate((el: HTMLElement) => el.click());
  const again = await foldHeights(page, link);
  expect(again.atOnce).toBe(first.end);
  await expect(target).toBeInViewport({ ratio: 1 });
});

test('choosing a folded section leaves the list to fade out (#235)', async ({ page }) => {
  await page.goto('/achilles', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Mục lục' }).click();
  const link = page.locator('dialog nav a[href="#sources"]');
  expect(await easedBy(link)).toContain('DIALOG opacity 200');
  await expect(fold(page)).toHaveAttribute('open');
});

for (const name of ['Tùy chọn', 'Cài đặt thuyết minh']) {
  test(`the menu "${name}" fades and slides in and out (#235)`, async ({ page }) => {
    await ready(page);
    const button = page.getByRole('button', { name, exact: true });
    const panel = page.locator('.popover', { has: button }).locator('.popover-panel');
    for (const open of [true, false]) {
      const eased = await easedBy(button);
      expect(eased).toContain('panel opacity 200');
      expect(eased).toContain('panel translate 200');
      await (open ? expect(panel).toBeVisible() : expect(panel).toBeHidden());
    }
  });
}

test.describe('with reduced motion', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

  test('no CSS transition runs, on the home page or an injury page', async ({ page }) => {
    await page.goto('/');
    expect(await durations(page)).toEqual(['0s']);
    await ready(page);
    expect(await durations(page)).toEqual(['0s']);
  });

  test('a fold and a menu open and close at once (#235)', async ({ page }) => {
    await page.goto('/achilles', { waitUntil: 'networkidle' });
    for (let i = 0; i < 2; i++) {
      const { before, atOnce, end } = await foldHeights(page, fold(page).locator('summary'));
      expect(end).not.toBe(before);
      expect(atOnce).toBe(end);
    }
    await ready(page);
    const button = page.getByRole('button', { name: 'Tùy chọn', exact: true });
    for (let i = 0; i < 2; i++) expect(await easedBy(button)).toEqual([]);
  });

  test('starting the narration does not scroll smoothly', async ({ page }) => {
    await recordScrolls(page);
    await ready(page);
    await startTour(page);
    await expect.poll(() => scrolls(page)).toEqual(['auto']);
  });

  test('a camera preset is reached at once', async ({ page }) => {
    await ready(page);
    await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click();
    await page.getByRole('button', { name: 'Nhãn', exact: true }).click();
    await expect(page.locator('.lbl', { hasText: 'Dải chậu chày' })).toBeVisible();
    // A label follows the camera, so where it stands says where the camera is. It is read frame by
    // frame inside the page: after the first change it may not move again.
    const places = await page.evaluate(async () => {
      const place = () =>
        [...document.querySelectorAll<HTMLElement>('.lbl')].find(
          (l) => l.textContent === 'Dải chậu chày',
        )?.style.transform;
      const frame = () => new Promise(requestAnimationFrame);
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Gối');
      const seen = [place()];
      button?.click();
      const start = performance.now();
      // Longer than the glide (0.7 s), and at least a few frames on a slow machine.
      for (let i = 0; i < 5 || performance.now() - start < 1_000; i++) {
        await frame();
        if (place() !== seen.at(-1)) seen.push(place());
      }
      return seen;
    });
    expect(places[0]).toMatch(/translate/);
    expect(places).toHaveLength(2);
  });
});
