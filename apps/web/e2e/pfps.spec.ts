import { expect, test } from '@playwright/test';

// The first page on the pf-compression model (ADR 0017, #121, #124).
test('the patellofemoral page loads its own model and compares in words', async ({ page }) => {
  test.slow(); // More scene actions than the 30 s budget fits on CI (docs/lessons.md, L2).
  await page.goto('/pfps');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đau quanh xương bánh chè');
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });

  const knee = page.getByLabel('Góc gập gối');
  const meter = page.getByTestId('sim-compression');
  await knee.fill('75');
  await expect(meter).toHaveText('Nhiều hơn');
  await knee.fill('45');
  await expect(meter).toHaveText('Tương đương');
  await knee.fill('10');
  await expect(meter).toHaveText('Ít hơn');
  await expect(meter).not.toContainText('%');

  // No hip control and no ITBS layers on this model.
  await expect(page.getByText('Độ sụp hông bên đối diện')).toHaveCount(0);
  await expect(page.getByTestId('sim-illustration-note')).toContainText('minh họa');

  // Only the run modes PFPS has, and no exercise meter or squat readout while one plays (#157, #160).
  const modes = page.getByRole('group', { name: 'Xem gối khi chạy' });
  await expect(modes.getByRole('button')).toHaveText(['Đường phẳng', 'Xuống dốc']);
  const zone = page.getByTestId('sim-zone');
  await expect(zone).toHaveText('Ngoài vùng gập sâu');
  await modes.getByRole('button', { name: 'Xuống dốc', exact: true }).click();
  await expect(meter).toHaveCount(0);
  await expect(zone).toHaveCount(0);
  await expect(page.getByTestId('sim-insight')).toContainText('Xuống dốc:');
  await modes.getByRole('button', { name: 'Xuống dốc', exact: true }).click();
  await expect(meter).toBeVisible();
  await expect(zone).toBeVisible();

  // Its own tour length and band name, not ITBS's (#151).
  await expect(page.getByRole('button', { name: /Nghe thuyết minh/ })).toHaveText(/· 1 phút$/);
  await expect(page.getByTestId('gait-chart').getByRole('img')).toHaveAttribute(
    'aria-label',
    /duỗi hơn vùng gập sâu 53 đến 90 độ\.$/,
  );
});

test('labels start off, and the tour shows only the label it is reading', async ({ page }) => {
  await page.goto('/pfps');
  const stage = page.getByTestId('sim-stage');
  await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  const label = (text: string) => page.locator('.lbl', { hasText: text });
  await expect(label('Xương bánh chè')).toBeHidden();

  await page.getByRole('button', { name: /Nghe thuyết minh/ }).click();
  await page.getByRole('button', { name: 'Bước 2: Bánh chè trượt', exact: true }).click();
  await expect(label('Xương bánh chè')).toBeVisible();
  await expect(label('Xương bánh chè')).toHaveClass(/lbl-focus/);
  await expect(label('Cơ thẳng đùi')).toBeHidden();

  await page.getByRole('button', { name: 'Thoát thuyết minh' }).click();
  await expect(label('Xương bánh chè')).toBeHidden();
});

// The meter and its text compare a squat with a leg-extension machine. Beside a line that says a
// squat presses harder the lower it goes, "less than the machine" reads as the opposite (#249).
test('the exercise comparison is away while the tour reads, and back when it is paused', async ({
  page,
}) => {
  test.slow();
  await page.route('**/narration/**', (r) => r.fulfill({ status: 404 }));
  await page.goto('/pfps');
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
  const card = page.getByTestId('sim-insight-card');
  await expect(card).toContainText('đá đùi');

  await page.getByRole('button', { name: /Nghe thuyết minh/ }).click();
  for (const name of ['Bước 3: Gối đỡ cả người', 'Bước 4: Ngồi xổm']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByTestId('tour-title')).toContainText(name.replace(/^.*: /, ''));
    await expect(card).toHaveCount(0);
  }
  await page.getByRole('button', { name: '⏸ Tạm dừng thuyết minh' }).click();
  await expect(card).toContainText('đá đùi');

  // Running: level first, then downhill within the same line; no meter in either.
  await page.getByRole('button', { name: 'Bước 5: Chạy xuống dốc', exact: true }).click();
  await expect(
    page
      .getByRole('group', { name: 'Xem gối khi chạy' })
      .getByRole('button', { name: 'Xuống dốc', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sim-compression')).toHaveCount(0);
  await expect(card).not.toContainText('đá đùi');
});
