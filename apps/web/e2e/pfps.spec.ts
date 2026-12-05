import { expect, test } from '@playwright/test';

// The first page on the pf-compression model (ADR 0017, #121, #124).
test('the patellofemoral page loads its own model and compares in words', async ({ page }) => {
  await page.goto('/pfps');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đau khớp chè đùi');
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
  await expect(page.getByTestId('gait-chart').getByRole('group').getByRole('button')).toHaveCount(
    2,
  );
  const zone = page.getByTestId('sim-zone');
  await expect(zone).toHaveText('Ngoài vùng gập sâu');
  await modes.getByRole('button', { name: 'Xuống dốc', exact: true }).click();
  await expect(meter).toHaveCount(0);
  await expect(zone).toHaveCount(0);
  await expect(page.locator('.readout-angle')).toBeVisible();
  await expect(page.getByTestId('sim-insight')).toContainText('màu đỏ sau bánh chè');
  await modes.getByRole('button', { name: 'Xuống dốc', exact: true }).click();
  await expect(meter).toBeVisible();
  await expect(zone).toBeVisible();

  // Its own tour length and band name, not ITBS's (#151).
  await expect(page.getByRole('button', { name: /Nghe thuyết minh/ })).toHaveText(/· 1 phút$/);
  await expect(page.getByTestId('gait-chart').getByRole('img')).toHaveAttribute(
    'aria-label',
    /Dải đỏ trong pha chạm đất là vùng gập sâu\./,
  );
});

test('names the knee structures, and lifts the label the tour is reading', async ({ page }) => {
  await page.goto('/pfps');
  const stage = page.getByTestId('sim-stage');
  await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  // Phones start without labels (v0.3): switch them on, then close the menu again.
  const menu = stage.getByRole('button', { name: 'Lớp', exact: true });
  await menu.click();
  const toggle = page
    .getByRole('group', { name: 'Lớp hiển thị' })
    .getByRole('button', { name: 'Nhãn', exact: true });
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await menu.click();
  const patella = page.locator('.lbl', { hasText: 'Xương bánh chè' });
  await expect(patella).toBeVisible();
  await expect(patella).not.toHaveClass(/lbl-focus/);

  await page.getByRole('button', { name: /Nghe thuyết minh/ }).click();
  await page.getByRole('button', { name: 'Bước 2: Khớp chè đùi', exact: true }).click();
  await expect(patella).toHaveClass(/lbl-focus/);
});
