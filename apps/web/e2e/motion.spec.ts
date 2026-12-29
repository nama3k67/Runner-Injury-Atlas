import { expect, type Page, test } from '@playwright/test';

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
        ['', '::before', '::after'].map((p) => getComputedStyle(el, p).transitionDuration),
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

test.describe('with reduced motion', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

  test('no CSS transition runs, on the home page or an injury page', async ({ page }) => {
    await page.goto('/');
    expect(await durations(page)).toEqual(['0s']);
    await ready(page);
    expect(await durations(page)).toEqual(['0s']);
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
