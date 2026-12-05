import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// Long-form sections start collapsed, links reach inside them, and a section menu is always in
// reach (#76).

interface SectionsFile {
  mechanism: { title: string };
  causes: { title: string };
  symptoms: { title: string; redFlags: string[] };
  tests: { title: string };
}
const sections = JSON.parse(
  readFileSync(join(process.cwd(), '../../content/injuries/itbs/sections.json'), 'utf8'),
) as SectionsFile;

const RED_FLAGS = 'Khi nào cần đi khám';

/** Every collapsible section, by the id of its heading. */
const FOLDED = [
  'red-flags',
  'co-che',
  'nguyen-nhan',
  'trieu-chung',
  'test',
  'rehab',
  'myths',
  'terms',
  'sources',
];
const fold = (page: Page, id: string) => page.locator(`section[aria-labelledby="${id}"] > details`);

const open = async (page: Page, hash = '') => {
  await page.goto(`/itbs${hash}`);
  // The first load blocks the main thread; wait for the scene before clicking (lessons.md L1).
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};

test.describe('collapsed sections', () => {
  test.slow();

  test('start collapsed with only their heading, and open by click or Enter', async ({ page }) => {
    await open(page);
    for (const id of FOLDED) await expect(fold(page, id)).not.toHaveAttribute('open');
    await expect(page.locator('section[aria-labelledby="co-che"] .intro')).toBeHidden();

    await page.getByRole('heading', { level: 2, name: sections.mechanism.title }).click();
    await expect(fold(page, 'co-che')).toHaveAttribute('open');
    await expect(page.locator('section[aria-labelledby="co-che"] .intro')).toBeVisible();

    await fold(page, 'nguyen-nhan').locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(fold(page, 'nguyen-nhan')).toHaveAttribute('open');
  });

  test('a source link opens the sources and scrolls to the source', async ({ page }) => {
    await open(page);
    await page.getByRole('heading', { level: 2, name: sections.mechanism.title }).click();
    const ref = page.locator('section[aria-labelledby="co-che"] sup a').first();
    const target = await ref.getAttribute('href');
    expect(target).toMatch(/^#r\d+$/);
    await ref.click();
    await expect(fold(page, 'sources')).toHaveAttribute('open');
    await expect(page.locator(`ol.sources li${target}`)).toBeInViewport();
  });

  test('a URL with a #hash inside a collapsed section opens it', async ({ page }) => {
    await open(page, '#r1');
    await expect(fold(page, 'sources')).toHaveAttribute('open');
    await expect(page.locator('ol.sources li#r1')).toBeInViewport();
  });

  test('the section menu stays in reach on a 375 px screen, scrolls sideways, and opens sections', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page);
    const menu = page.getByRole('navigation', { name: 'Mục lục' });
    expect(await menu.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(menu).toBeInViewport();

    await menu.getByRole('link', { name: 'Từ điển' }).click();
    await expect(fold(page, 'terms')).toHaveAttribute('open');
    await expect(fold(page, 'terms').locator('summary')).toBeFocused();
    await expect(page.getByRole('heading', { level: 2, name: 'Từ điển' })).toBeInViewport();

    await menu.getByRole('link', { name: 'Nguồn' }).click();
    await expect(fold(page, 'sources')).toHaveAttribute('open');
  });

  test('every menu link has a target on the page, and following it shows the target (#95)', async ({
    page,
  }) => {
    await open(page);
    const menu = page.getByRole('navigation', { name: 'Mục lục' });
    const hrefs = await menu
      .getByRole('link')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href).toMatch(/^#[\w-]+$/);
      const target = page.locator(href);
      await expect(target, href).toHaveCount(1);
      await menu.locator(`a[href="${href}"]`).click();
      await expect(target, href).toBeVisible();
      await expect(target, href).toBeInViewport();
    }
  });
});

test.describe('page order (#167)', () => {
  // Symptoms first, the red flags right after them, the reference parts last.
  const ORDER = [
    'sim',
    'trieu-chung',
    'red-flags',
    'nguyen-nhan',
    'test',
    'co-che',
    'rehab',
    'myths',
    'terms',
    'feedback',
    'sources',
  ];

  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: sections and the menu follow the reading order`, async ({ page }) => {
      await page.goto(`/${slug}`);
      const headings = await page.locator('main h2[id]').evaluateAll((hs) => hs.map((h) => h.id));
      expect(headings).toEqual(ORDER);
      const menu = await page
        .getByRole('navigation', { name: 'Mục lục' })
        .getByRole('link')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(menu).toEqual(ORDER.map((id) => `#${id}`));
    });
  }
});

test.describe('when to see a doctor (#106, #114, #131, #167)', () => {
  test.slow();

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 812 },
  ]) {
    test(`sits right after the symptoms, before the causes, at ${viewport.width} px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      const region = page.getByRole('region', { name: RED_FLAGS });
      // Closed by default: its items are in the DOM but hidden from the accessibility tree.
      await expect(region.locator('li')).toHaveCount(sections.symptoms.redFlags.length);
      await expect(fold(page, 'red-flags')).not.toHaveAttribute('open');
      const top = async (selector: string) =>
        (await page.locator(selector).first().boundingBox())?.y ?? Number.NaN;
      expect(await top('#red-flags')).toBeGreaterThan(await top('#trieu-chung'));
      expect(await top('#red-flags')).toBeLessThan(await top('#nguyen-nhan'));
    });
  }

  test('replaces the at-a-glance list and is not repeated in the symptoms', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('region', { name: 'Tóm tắt nhanh' })).toHaveCount(0);
    await expect(page.locator('#red-flags')).toHaveCount(1);
    await expect(fold(page, 'trieu-chung').locator('#red-flags, .flag')).toHaveCount(0);
  });

  test('the section menu lists it after the symptoms, and it and #red-flags land on it', async ({
    page,
  }) => {
    await open(page, '#red-flags');
    await expect(fold(page, 'red-flags')).toHaveAttribute('open');
    await expect(page.locator('#red-flags')).toBeInViewport();
    await page.getByRole('heading', { level: 2, name: RED_FLAGS }).click();
    await expect(fold(page, 'red-flags')).not.toHaveAttribute('open');
    const menu = page.getByRole('navigation', { name: 'Mục lục' });
    await expect(menu.getByRole('link').nth(0)).toHaveText('Mô phỏng 3D');
    await expect(menu.getByRole('link').nth(1)).toHaveText('Triệu chứng');
    await expect(menu.getByRole('link').nth(2)).toHaveText('Đi khám');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await menu.getByRole('link', { name: 'Đi khám' }).click();
    await expect(fold(page, 'red-flags')).toHaveAttribute('open');
    await expect(page.locator('#red-flags')).toBeInViewport();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every section can still be opened and read', async ({ page }) => {
    await page.goto('/itbs');
    await page.getByRole('heading', { level: 2, name: 'Phục hồi theo giai đoạn' }).click();
    await expect(page.locator('.phases > li').first()).toBeVisible();
  });

  test('the red flags are in the prerendered HTML and open by click', async ({ page }) => {
    await page.goto('/itbs');
    const items = page.getByRole('region', { name: RED_FLAGS }).locator('li');
    await expect(items).toHaveCount(sections.symptoms.redFlags.length);
    await page.getByRole('heading', { level: 2, name: RED_FLAGS }).click();
    await expect(items.first()).toBeVisible();
  });
});
