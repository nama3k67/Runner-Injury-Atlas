import { expect, type Locator, type Page, test } from '@playwright/test';

// The simulation panel and the header follow the v0.3 layout (#86).

const open = async (page: Page) => {
  await page.goto('/itbs');
  // The first load blocks the main thread; wait for the scene before measuring (lessons.md L1).
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};
const top = async (l: Locator) => (await l.boundingBox())?.y ?? Number.NaN;

test.describe('simulation panel at a desktop width', () => {
  test.slow();
  // Both projects run these at 1280 px; only the width decides the layout.
  test.use({ viewport: { width: 1280, height: 800 } });

  test('every control fits the pane without an inner scrollbar', async ({ page }) => {
    await open(page);
    const pane = page.locator('#sim-pane-controls');
    await expect(page.getByRole('combobox', { name: /Giọng đọc/ })).toBeVisible();
    const { scrollHeight, clientHeight } = await pane.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
  });

  test('the voice menu sits below the run modes and layers', async ({ page }) => {
    await open(page);
    const voice = page.getByRole('combobox', { name: /Giọng đọc/ });
    const layers = page.getByRole('group', { name: 'Lớp hiển thị' });
    const knee = page.getByRole('slider', { name: /Góc gập gối/ });
    expect(await top(voice)).toBeGreaterThan(await top(layers));
    expect(await top(knee)).toBeLessThan(await top(layers));
  });

  test('the four run modes share one row, in v0.3 order', async ({ page }) => {
    await open(page);
    const buttons = page.getByRole('group', { name: 'Chế độ chạy' }).getByRole('button');
    await expect(buttons).toHaveText(['Tay', 'Đường phẳng', 'Xuống dốc', 'Chạy nhanh']);
    const tops = await buttons.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
  });

  test('the tour button is the filled call to action, with a focus ring', async ({ page }) => {
    await open(page);
    const cta = page.getByRole('button', { name: /Nghe thuyết minh/ });
    expect(await cta.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('gradient');
    await cta.focus();
    expect(await cta.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  });
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
]) {
  test(`brand and section menu share one sticky header at ${viewport.width} px`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(viewport);
    await open(page);
    const header = page.getByRole('banner');
    const menu = header.getByRole('navigation', { name: 'Mục lục' });
    await expect(header.getByRole('link', { name: 'Atlas Chấn thương Runner' })).toBeVisible();
    await expect(menu).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(header).toBeInViewport();
    expect(await top(header)).toBe(0);
    if (viewport.width < 680) {
      expect(await menu.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    }
  });
}
