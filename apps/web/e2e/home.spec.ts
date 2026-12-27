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
