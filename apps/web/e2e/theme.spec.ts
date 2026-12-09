import { expect, type Page, test } from '@playwright/test';

// Light and dark theme (#178): follows the system, a switch in the header, the stage stays dark.
const LIGHT_BG = 'rgb(246, 249, 252)';
const DARK_BG = 'rgb(10, 15, 26)';

const bodyBg = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** Records the theme at the first animation frame, which comes before the first paint. */
const recordFirstFrame = (page: Page) =>
  page.addInitScript(() => {
    requestAnimationFrame(() => {
      (window as unknown as { firstFrameTheme?: string }).firstFrameTheme =
        document.documentElement.dataset.theme ?? 'none';
    });
  });

const firstFrameTheme = (page: Page) =>
  page.evaluate(() => (window as unknown as { firstFrameTheme?: string }).firstFrameTheme);

const pick = async (page: Page, name: 'Hệ thống' | 'Sáng' | 'Tối') => {
  const header = page.getByRole('banner');
  await header.getByRole('button', { name: 'Giao diện' }).click();
  await header.getByRole('button', { name, exact: true }).click();
};

for (const scheme of ['light', 'dark'] as const) {
  test(`a first visit follows a ${scheme} system, from the first frame`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await recordFirstFrame(page);
    await page.goto('/itbs');
    expect(await firstFrameTheme(page)).toBe(scheme);
    expect(await bodyBg(page)).toBe(scheme === 'light' ? LIGHT_BG : DARK_BG);
  });
}

test('the switch overrides the system and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await pick(page, 'Tối');
  expect(await bodyBg(page)).toBe(DARK_BG);
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Tối', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  await recordFirstFrame(page);
  await page.reload();
  expect(await firstFrameTheme(page)).toBe('dark');
  expect(await bodyBg(page)).toBe(DARK_BG);

  // Back to the system: nothing stored, and a change of system scheme is followed live.
  await pick(page, 'Hệ thống');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
  expect(await bodyBg(page)).toBe(LIGHT_BG);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => bodyBg(page)).toBe(DARK_BG);
});

test('the light theme keeps the header and the 3D stage navy', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/itbs');
  const stage = page.getByTestId('sim-stage');
  await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  const look = await stage.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.getPropertyValue('--bg').trim(), scheme: s.colorScheme };
  });
  expect(look).toEqual({ bg: '#0a2540', scheme: 'dark' });
  const header = await page
    .locator('header.top')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--bg').trim());
  expect(header).toBe('#0a2540');
  expect(await bodyBg(page)).toBe(LIGHT_BG);
});
