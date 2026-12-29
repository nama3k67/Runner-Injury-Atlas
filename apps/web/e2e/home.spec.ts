import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// The home page (HOME-1, HOME-2, HOME-5). What it must show is read from content/, never named here.
const root = join(process.cwd(), '../../content/injuries');
const injuries = readdirSync(root).map(
  (slug) =>
    JSON.parse(readFileSync(join(root, slug, 'injury.json'), 'utf8')) as {
      slug: string;
      title: { vi: string };
      regions: string[];
    },
);
const regions = [...new Set(injuries.flatMap((i) => i.regions))];

const legs = (page: Page) => page.getByRole('group', { name: 'Chọn chỗ đau trên hình chân' });
const note = (page: Page) => page.getByTestId('spot-note');
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('the list has every injury with a page once, and each row opens it (HOME-2)', async ({
  page,
}) => {
  await page.goto('/');
  const links = page.getByTestId('injury-list').getByRole('link');
  await expect(links).toHaveCount(injuries.length);
  for (const { slug, title } of injuries) {
    await links.filter({ hasText: title.vi }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}$`));
    await page.goBack();
  }
});

test('each spot names every injury felt there, as a possibility (HOME-1, BR-8)', async ({
  page,
}) => {
  await page.goto('/');
  const spots = legs(page).getByRole('button');
  await expect(spots).toHaveCount(regions.length);
  const seen: string[] = [];
  for (const spot of await spots.all()) {
    // The heel is below a 720 px screen, and a mouse click does not scroll by itself.
    await spot.scrollIntoViewIfNeeded();
    // A tap in the middle of the target, over any neighbour drawn on top of it.
    const box = await spot.boundingBox();
    if (!box) throw new Error('spot has no box');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(spot).toHaveAttribute('aria-pressed', 'true');
    await expect(legs(page).locator('[aria-pressed="true"]')).toHaveCount(1);
    const name = (await spot.getAttribute('aria-label')) ?? '';
    await expect(note(page).getByRole('heading')).toHaveText(name);
    await expect(note(page)).toContainText('Có thể do ');
    await expect(note(page)).not.toContainText('bạn bị');
    for (const link of await note(page).getByRole('link').all())
      seen.push((await link.getAttribute('href')) ?? '');
  }
  const want = injuries.flatMap((i) => i.regions.map(() => `/${i.slug}`));
  expect(seen.sort()).toEqual(want.sort());
});

test('a spot can be picked and its injury opened by keyboard', async ({ page }) => {
  await page.goto('/');
  const spot = legs(page).locator('[aria-pressed="false"]').first();
  const name = (await spot.getAttribute('aria-label')) ?? '';
  await spot.press('Enter');
  await expect(note(page).getByRole('heading')).toHaveText(name);
  await note(page).getByRole('link').first().press('Enter');
  await expect(page).toHaveURL(/\/[a-z]+$/);
});

test('without JavaScript the list and the first note are there', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('Có thể do');
  for (const { slug, title } of injuries) {
    expect(html).toContain(`href="/${slug}"`);
    expect(html).toContain(title.vi);
  }
});

test('the 3D model is never downloaded (HOME-5)', async ({ page }) => {
  const model: string[] = [];
  page.on('request', (r) => {
    if (/\/anatomy\/|AnatomyScene|\.glb/.test(r.url())) model.push(r.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  for (const spot of await legs(page).getByRole('button').all()) await spot.press('Enter');
  // Pointing at a link preloads its page.
  for (const link of await page.getByTestId('injury-list').getByRole('link').all())
    await link.hover();
  await page.waitForLoadState('networkidle');
  expect(model).toEqual([]);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('nothing that is not built yet or not wanted: no assistant, menu or status', async ({
  page,
}) => {
  await page.goto('/');
  const text = await page.locator('body').textContent();
  for (const word of ['Hỏi trợ lý', 'Game', 'Bản nháp', 'đã duyệt', 'Sắp có'])
    expect(text).not.toContain(word);
});

for (const width of [901, 1280, 1920]) {
  test(`at ${width} px the note is beside the legs, above the near hills and trees`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    for (const spot of await legs(page).getByRole('button').all()) {
      await spot.press('Enter');
      const [n, l, list] = await Promise.all([
        note(page).boundingBox(),
        legs(page).boundingBox(),
        page.getByTestId('injury-list').boundingBox(),
      ]);
      if (!n || !l || !list) throw new Error('missing box');
      // The front of the knee is at 88% of the drawing; only the shoe, far below, reaches further.
      expect(n.x).toBeGreaterThanOrEqual(l.x + l.width * 0.9);
      expect(l.x).toBeGreaterThanOrEqual(list.x + list.width);
      // Links on the near hills would have less than 4.5:1 (theme-tokens.test.ts).
      const hills = await page
        .getByTestId('near-hills')
        .evaluate((el) => el.getBoundingClientRect().top);
      const trees = await page.evaluate(
        () => document.querySelector('#firs')?.closest('svg')?.getBoundingClientRect().top ?? 0,
      );
      expect(n.y + n.height).toBeLessThanOrEqual(Math.min(hills, trees));
    }
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

test('at 375 px: one column, targets of 44 px, no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const bottom = async (l: ReturnType<Page['locator']>) => {
    const b = await l.boundingBox();
    return (b?.y ?? 0) + (b?.height ?? 0);
  };
  const top = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())?.y ?? 0;
  expect(await top(note(page))).toBeGreaterThan(await bottom(legs(page)));
  expect(await top(page.getByTestId('injury-list'))).toBeGreaterThan(await bottom(note(page)));
  for (const target of [
    ...(await legs(page).getByRole('button').all()),
    ...(await page.getByTestId('injury-list').getByRole('link').all()),
  ])
    expect((await target.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

// Picking a spot (#237): the dots, the line and the note ease, and the reader never waits for them.

/** Picks a spot that is not picked and looks at the page in the next frame, while things ease. */
const pickAnother = (page: Page) =>
  page.evaluate(async () => {
    const need = <T extends Element>(selector: string) => {
      const el = document.querySelector<T>(selector);
      if (!el) throw new Error(`no ${selector}`);
      return el;
    };
    const frame = () => new Promise(requestAnimationFrame);
    const note = need('[data-testid="spot-note"]');
    const list = need('[data-testid="injury-list"]');
    const [before, spot] = [
      need<HTMLElement>('fieldset [aria-pressed="true"]'),
      need<HTMLElement>('fieldset [aria-pressed="false"]'),
    ];
    const what = (el: Element | null) =>
      el === before.firstElementChild
        ? 'earlier dot'
        : el === spot.firstElementChild
          ? 'picked dot'
          : el && note.contains(el)
            ? 'note'
            : (el?.tagName ?? '');
    // What a screen reader hears of: content put into the live region.
    const announced: string[] = [];
    const watch = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') announced.push(r.target.textContent ?? '');
        for (const n of r.addedNodes) announced.push(n.textContent ?? '');
      }
    });
    watch.observe(note, { childList: true, characterData: true, subtree: true });

    spot.click();
    await frame();
    const eased = document.getAnimations().map((a) => {
      const effect = a.effect as KeyframeEffect;
      const property = a instanceof CSSTransition ? a.transitionProperty : 'keyframes';
      const steps = effect.getKeyframes().map((k) => String(k[property]));
      return {
        what: what(effect.target),
        change: `${property} ${steps.join(' > ')}`,
        timing: `${effect.getTiming().duration} ${effect.getTiming().easing}`,
      };
    });
    const text = note.textContent;
    // From here to well after the end, nothing below the note may move again.
    const tops = new Set<number>();
    const start = performance.now();
    for (let i = 0; i < 5 || performance.now() - start < 400; i++) {
      tops.add(list.getBoundingClientRect().top);
      await frame();
    }
    watch.disconnect();
    return {
      eased,
      text,
      announced,
      tops: tops.size,
      heading: note.querySelector('h2')?.textContent,
      earlier: before.getAttribute('aria-label') ?? '',
      picked: spot.getAttribute('aria-label') ?? '',
      sizes: [before, spot].map((b) => getComputedStyle(b.firstElementChild ?? b).width),
    };
  });

test('a picked spot grows, the earlier one shrinks, and the line and note fade in (#237)', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const { eased, sizes } = await pickAnother(page);
  const changes = eased.map((e) => `${e.what}: ${e.change}`);
  expect(changes).toContain('picked dot: width 16px > 24px');
  expect(changes).toContain('earlier dot: width 24px > 16px');
  expect(changes).toContain('note: opacity 0 > 1');
  // The line is beside the legs only on a wide screen.
  const wide = (page.viewportSize()?.width ?? 0) > 900;
  expect(changes.filter((c) => c === 'path: opacity 0 > 1')).toHaveLength(wide ? 1 : 0);
  expect([...new Set(eased.map((e) => e.timing))]).toEqual(['200 cubic-bezier(0.2, 0, 0, 1)']);
  expect(sizes).toEqual(['16px', '24px']);
});

test('the new note replaces the old one, is announced once and moves nothing later (#237)', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const { text, announced, heading, earlier, picked, tops } = await pickAnother(page);
  expect(heading).toBe(picked);
  expect(text).not.toContain(earlier);
  expect(announced).toEqual([text]);
  expect(tops).toBe(1);
});

test('a link in the note opens while the note is still fading in (#237)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    document.querySelector<HTMLElement>('fieldset [aria-pressed="false"]')?.click();
    await new Promise(requestAnimationFrame);
    for (const a of document.getAnimations()) a.pause();
  });
  const link = note(page).getByRole('link').first();
  expect(
    await link.evaluate((el) => {
      let shown = 1;
      for (let e: Element | null = el; e; e = e.parentElement)
        shown *= Number(getComputedStyle(e).opacity);
      return shown;
    }),
  ).toBeLessThan(0.5);
  const href = (await link.getAttribute('href')) ?? '';
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('nothing fades when the page opens or the look switches (#237)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { faded: number };
    w.faded = 0;
    document.addEventListener('transitionrun', (e) => {
      if (e.propertyName === 'opacity') w.faded++;
    });
  });
  const faded = () => page.evaluate(() => (window as unknown as { faded: number }).faded);
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(await faded()).toBe(0);
  await pickAnother(page);
  const after = await faded();
  expect(after).toBeGreaterThan(0);
  // The beam appears with the night look.
  await page.getByRole('button', { name: 'Giao diện đêm', exact: true }).click();
  await page.waitForTimeout(100);
  expect(await faded()).toBe(after);
});

test('with reduced motion a pick changes everything at once (#237)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'networkidle' });
  const { eased, heading, picked, sizes } = await pickAnother(page);
  expect(eased).toEqual([]);
  expect(heading).toBe(picked);
  expect(sizes).toEqual(['16px', '24px']);
});
