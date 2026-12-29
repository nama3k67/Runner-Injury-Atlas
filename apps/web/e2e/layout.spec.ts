import { expect, type Locator, type Page, test } from '@playwright/test';

// The simulation panel answers one question, what happens at this knee angle, and everything else
// lives elsewhere (#93).

const open = async (page: Page) => {
  await page.goto('/itbs');
  // The first load blocks the main thread; wait for the scene before measuring (lessons.md L1).
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};
const top = async (l: Locator) => (await l.boundingBox())?.y ?? Number.NaN;
const height = async (l: Locator) => (await l.boundingBox())?.height ?? Number.NaN;

test.describe('simulation panel at a desktop width', () => {
  test.slow();
  // Both projects run these at 1280 px; only the width decides the layout.
  test.use({ viewport: { width: 1280, height: 800 } });

  test('every control is in view in a panel as tall as the stage, even with the longest text', async ({
    page,
  }) => {
    await open(page);
    const pane = page.getByTestId('sim-panel');
    const hip = page.getByLabel('Độ sụp hông bên đối diện');
    const box = await pane.boundingBox();
    // Only the explanation may scroll: it is last, so its length never moves a control.
    const hipAt = await top(hip);
    const fits = async () => {
      expect(await pane.evaluate((el) => el.scrollTop)).toBe(0);
      expect(await top(hip)).toBe(hipAt);
      expect(hipAt + (await height(hip))).toBeLessThan((box?.y ?? 0) + (box?.height ?? 0));
    };
    // Impingement band plus the hip-drop addendum: the longest manual insight.
    await page.getByLabel('Góc gập gối').fill('25');
    await hip.fill(await hip.evaluate((el) => (el as HTMLInputElement).max));
    await expect(page.getByTestId('sim-insight-hip')).toBeVisible();
    await fits();
    // A run mode shows its own explanation instead.
    await page
      .getByRole('group', { name: 'Xem gối khi chạy' })
      .getByRole('button', { name: 'Xuống dốc', exact: true })
      .click();
    await expect(page.getByTestId('sim-insight')).toContainText('Xuống dốc:');
    await fits();

    expect(box?.height).toBe(600);
    expect(await height(page.getByTestId('sim-stage'))).toBe(600);
  });

  test('the pane holds only the narration, knee, run modes, hip and explanation, in that order', async ({
    page,
  }) => {
    await open(page);
    const pane = page.getByTestId('sim-panel');
    const order = [
      pane.getByRole('button', { name: /Nghe thuyết minh/ }),
      pane.getByRole('slider', { name: /Góc gập gối/ }),
      pane.getByRole('group', { name: 'Xem gối khi chạy' }),
      pane.getByRole('slider', { name: /Độ sụp hông/ }),
      pane.getByTestId('sim-insight-card'),
    ];
    const tops = [];
    for (const l of order) tops.push(await top(l));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    // The compression meter is in the insight card.
    await expect(pane.getByTestId('sim-insight-card').getByTestId('sim-compression')).toBeVisible();

    // Moved out of the pane, or gone as duplicates.
    await expect(pane.getByRole('group', { name: 'Lớp hiển thị' })).toHaveCount(0);
    await expect(pane.getByText('Vùng đỏ:')).toHaveCount(0);
    await expect(pane.getByText('Đường cong định tính')).toHaveCount(0);
    await expect(pane.getByTestId('sim-illustration-note')).toHaveCount(0);
  });

  test('the knee slider tells screen readers where the zone is', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('slider', { name: /Góc gập gối/ })).toHaveAccessibleDescription(
      /20–30° vùng ép/,
    );
  });

  test('one illustration note sits under the stage', async ({ page }) => {
    await open(page);
    const note = page.getByTestId('sim-illustration-note');
    await expect(note).toHaveCount(1);
    await expect(note).toContainText('Sợi căng');
    await expect(note).toContainText(/mức ép/i);
    const stage = await page.getByTestId('sim-stage').boundingBox();
    expect(await top(note)).toBeGreaterThan((stage?.y ?? 0) + (stage?.height ?? 0));
  });

  test('the options open from the stage and close with Escape', async ({ page }) => {
    await open(page);
    const button = page
      .getByTestId('sim-stage')
      .getByRole('button', { name: 'Tùy chọn', exact: true });
    const group = page.getByRole('group', { name: 'Lớp hiển thị' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(group).toBeHidden();

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(group.getByRole('button')).toHaveText([
      'Xương',
      'Cơ',
      'Dải chậu chày',
      'Lớp mỡ',
      'Nhãn',
      'Sợi căng',
    ]);
    const bone = group.getByRole('button', { name: 'Xương', exact: true });
    await bone.click();
    await expect(bone).toHaveAttribute('aria-pressed', 'false');

    await page.keyboard.press('Escape');
    await expect(group).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('the voice menu opens from a settings button by the tour button', async ({ page }) => {
    await open(page);
    const button = page.getByRole('button', { name: 'Cài đặt thuyết minh' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect(page.getByRole('combobox', { name: /Giọng đọc/ })).toBeVisible();
    await expect(page.getByText('được tạo bằng AI với')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox', { name: /Giọng đọc/ })).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('the three run modes share one row, one line each, in v0.3 order', async ({ page }) => {
    await open(page);
    const buttons = page.getByRole('group', { name: 'Xem gối khi chạy' }).getByRole('button');
    await expect(buttons).toHaveText(['Đường phẳng', 'Xuống dốc', 'Chạy nhanh']);
    const boxes = await buttons.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        // One client rect per line box the label's text occupies.
        const text = document.createRange();
        text.selectNodeContents(e);
        return { top: r.top, height: r.height, lines: text.getClientRects().length };
      }),
    );
    expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
    expect(new Set(boxes.map((b) => b.height)).size).toBe(1);
    for (const b of boxes) expect(b.lines).toBe(1);
  });

  test('the tour button is the filled call to action, with a focus ring', async ({ page }) => {
    await open(page);
    const cta = page.getByRole('button', { name: /Nghe thuyết minh/ });
    expect(await cta.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      'rgb(255, 185, 0)',
    );
    await cta.focus();
    expect(await cta.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  });

  test('the settings button beside it is square and as tall as it (#171)', async ({ page }) => {
    await open(page);
    const [cta, gear, row] = await Promise.all([
      page.getByRole('button', { name: /Nghe thuyết minh/ }).boundingBox(),
      page.getByRole('button', { name: 'Cài đặt thuyết minh' }).boundingBox(),
      page.getByTestId('tour-row').boundingBox(),
    ]);
    expect(Math.round(gear?.y ?? 0)).toBe(Math.round(cta?.y ?? -1));
    expect(Math.round(gear?.height ?? 0)).toBe(Math.round(cta?.height ?? -1));
    expect(Math.abs((gear?.width ?? 0) - (gear?.height ?? -9))).toBeLessThan(1);
    // Inside the row, not spilling past the pane's edge.
    expect((gear?.x ?? 0) + (gear?.width ?? 0)).toBeLessThanOrEqual(
      (row?.x ?? 0) + (row?.width ?? 0),
    );
    // The icon is drawn, not a font glyph, so it sits at the centre on every system.
    const icon = await page
      .getByRole('button', { name: 'Cài đặt thuyết minh' })
      .locator('svg')
      .boundingBox();
    const centre = (b: typeof gear) => [
      (b?.x ?? 0) + (b?.width ?? 0) / 2,
      (b?.y ?? 0) + (b?.height ?? 0) / 2,
    ];
    const [ix = 0, iy = 0] = centre(icon);
    const [gx = 0, gy = 0] = centre(gear);
    expect(Math.abs(ix - gx)).toBeLessThan(0.5);
    expect(Math.abs(iy - gy)).toBeLessThan(0.5);
  });
});

test('on a 375 px screen the options open inside the stage', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  const stage = page.getByTestId('sim-stage');
  await stage.getByRole('button', { name: 'Tùy chọn', exact: true }).click();
  const [s, panel] = await Promise.all([
    stage.boundingBox(),
    page.getByRole('group', { name: 'Lớp hiển thị' }).boundingBox(),
  ]);
  expect(panel?.x ?? -1).toBeGreaterThanOrEqual(s?.x ?? 0);
  expect((panel?.x ?? 0) + (panel?.width ?? 0)).toBeLessThanOrEqual((s?.x ?? 0) + (s?.width ?? 0));
});

test('at 375 px every control is at least 44 px high and the page does not scroll sideways (#195)', async ({
  page,
}) => {
  // Sizes only: nothing is measured while a menu slides or a fold eases.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  test.slow();
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  const low = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('button, summary, select, input[type="range"]')]
        .filter((el) => el.checkVisibility())
        .map((el) => [el.textContent || el.getAttribute('aria-label'), el.getBoundingClientRect()])
        .filter(([, r]) => (r as DOMRect).height < 44)
        .map(([name, r]) => `${name}: ${(r as DOMRect).height}`),
    );
  const sideways = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await low()).toEqual([]);
  // With the hidden controls out too: the narration, the layers and the voice menu.
  await page.getByRole('button', { name: /Nghe thuyết minh/ }).click();
  await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click();
  expect(await low()).toEqual([]);
  await page.getByRole('button', { name: 'Cài đặt thuyết minh' }).click();
  expect(await low()).toEqual([]);
  // And with every section open.
  await page.evaluate(() => {
    for (const d of document.querySelectorAll('details')) d.open = true;
  });
  expect(await sideways()).toBeLessThanOrEqual(0);
});
