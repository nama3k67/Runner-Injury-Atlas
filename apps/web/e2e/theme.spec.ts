import { expect, type Page, test } from '@playwright/test';

// Light by default, night by choice (HOME-4); the 3D stage stays dark in both.
const LIGHT_BG = 'rgb(232, 232, 227)';
const DARK_BG = 'rgb(22, 27, 29)';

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

const switchTo = (page: Page, look: 'đêm' | 'sáng') =>
  page.getByRole('banner').getByRole('button', { name: `Giao diện ${look}`, exact: true });

for (const scheme of ['light', 'dark'] as const) {
  test(`a first visit is light on a ${scheme} system, from the first frame (HOME-4)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await recordFirstFrame(page);
    await page.goto('/itbs');
    expect(await firstFrameTheme(page)).toBe('light');
    expect(await bodyBg(page)).toBe(LIGHT_BG);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'light',
    );
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, colorScheme: 'dark' });
  test('the page is light (HOME-4)', async ({ page }) => {
    await page.goto('/itbs');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG);
  });
});

test('the button names the other look; the choice is remembered on every page (HOME-4)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(switchTo(page, 'sáng')).toHaveCount(0);
  await switchTo(page, 'đêm').click();
  expect(await bodyBg(page)).toBe(DARK_BG);
  await expect(switchTo(page, 'đêm')).toHaveCount(0);
  await expect(switchTo(page, 'sáng')).toBeFocused();
  // One font in both looks: the old night font drew "ấ" like "ẫ".
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'font-family',
    /^"Be Vietnam Pro"/,
  );

  await recordFirstFrame(page);
  for (const path of ['/', '/itbs', '/achilles']) {
    await page.goto(path);
    expect(await firstFrameTheme(page)).toBe('dark');
    expect(await bodyBg(page)).toBe(DARK_BG);
  }

  // Back to light by keyboard, remembered too.
  await switchTo(page, 'sáng').press('Enter');
  expect(await bodyBg(page)).toBe(LIGHT_BG);
  await page.reload();
  expect(await firstFrameTheme(page)).toBe('light');
});

test('the header has no menu, and the look button is only an icon with a name', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('banner').getByRole('navigation')).toHaveCount(0);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 812 });
    const button = switchTo(page, 'đêm');
    await expect(button.locator('svg:visible')).toHaveCount(1);
    // The name is the tooltip and is there for screen readers, but is not drawn.
    await expect(button.getByTitle('Giao diện đêm', { exact: true })).toBeVisible();
    const name = await button.getByText('Giao diện đêm', { exact: true }).boundingBox();
    expect(name?.width ?? 99).toBeLessThanOrEqual(1);
    await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(button).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    // Big enough to tap.
    const box = await button.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  }
});

test('the 3D stage looks the same in both looks; the header follows the page', async ({ page }) => {
  const look = async (theme: 'light' | 'dark') => {
    await page.goto('/itbs');
    await page.evaluate((t) => localStorage.setItem('theme', t), theme);
    await page.reload();
    const stage = page.getByTestId('sim-stage');
    await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
    return {
      stage: await stage.evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.backgroundColor, s.color, s.colorScheme, s.getPropertyValue('--panel').trim()];
      }),
      header: await page.getByRole('banner').evaluate((el) => getComputedStyle(el).color),
      text: await page.evaluate(() => getComputedStyle(document.body).color),
    };
  };
  const light = await look('light');
  const dark = await look('dark');
  expect(light.stage).toEqual(['rgb(2, 47, 46)', 'rgb(241, 243, 243)', 'dark', '#022f2e']);
  expect(dark.stage).toEqual(light.stage);
  expect(light.header).toBe(light.text);
  expect(dark.header).toBe(dark.text);
  expect(light.header).not.toBe(dark.header);
});
