import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// Long-form sections start collapsed, links reach inside them, and a section menu is always in
// reach (#76).

interface SectionsFile {
  mechanism: { title: string };
  causes: { title: string };
  symptoms: { title: string };
  tests: { title: string };
}
const sections = JSON.parse(
  readFileSync(join(process.cwd(), '../../content/injuries/itbs/sections.json'), 'utf8'),
) as SectionsFile;

/** Every collapsible section, by the id of its heading. */
const FOLDED = [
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
});

test.describe('at a glance (#75)', () => {
  test.slow();

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 812 },
  ]) {
    test(`sits under the lead, before the 3D scene, at ${viewport.width} px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await open(page);
      const glance = page.getByRole('region', { name: 'Tóm tắt nhanh' });
      await expect(glance.getByRole('listitem')).toHaveCount(4);
      const top = async (selector: string) =>
        (await page.locator(selector).first().boundingBox())?.y ?? Number.NaN;
      expect(await top('.glance')).toBeGreaterThan(await top('.lead'));
      expect(await top('.glance')).toBeLessThan(await top('[data-testid="sim-stage"]'));
    });
  }

  test('its red-flag link opens the symptoms and scrolls to the red flags', async ({ page }) => {
    await open(page);
    await page
      .getByRole('region', { name: 'Tóm tắt nhanh' })
      .getByRole('link', { name: /dấu hiệu cần đi khám/ })
      .click();
    await expect(fold(page, 'trieu-chung')).toHaveAttribute('open');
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

  test('the summary is in the prerendered HTML', async ({ page }) => {
    await page.goto('/itbs');
    await expect(
      page.getByRole('region', { name: 'Tóm tắt nhanh' }).getByRole('listitem'),
    ).toHaveCount(4);
  });
});
