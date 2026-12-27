import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

// The first short page (INJ-7, #204): an injury without a simulation.
const PARTS = ['Đau ở đâu, lúc nào', 'Dễ nhầm với', 'Khi nào cần đi khám', 'Nên làm gì, tránh gì'];
const text = readFileSync(
  join(process.cwd(), '../../content/injuries/achilles/sections.json'),
  'utf8',
);
const cited = [...new Set([...text.matchAll(/\[\^(r\d+)\]/g)].map((m) => m[1]))];

test('home opens the Achilles page, which never downloads the 3D model', async ({ page }) => {
  const model: string[] = [];
  page.on('request', (r) => {
    if (/\/anatomy\/|AnatomyScene|narration|\.glb/.test(r.url())) model.push(r.url());
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Đau gân Achilles' }).click();
  await expect(page).toHaveURL(/\/achilles$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đau ngay trên gót chân');
  await page.goto('/achilles', { waitUntil: 'networkidle' });
  for (const name of PARTS)
    await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
  await expect(page.getByTestId('sim-stage')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(model).toEqual([]);
});

test('a source number opens the sources: only those this page cites, from 1', async ({ page }) => {
  await page.goto('/achilles');
  const numbers = await page
    .locator('main sup a')
    .evaluateAll((as) => as.map((a) => Number(a.textContent)));
  expect([...new Set(numbers)].sort()).toEqual(cited.map((_, i) => i + 1));
  await page.getByRole('region', { name: PARTS[2] }).locator('sup a').first().click();
  const items = page.locator('ol.sources li');
  await expect(items.first()).toBeVisible();
  const ids = await items.evaluateAll((els) => els.map((el) => el.id));
  expect([...ids].sort()).toEqual([...cited].sort());
});

test('at 375 px nothing scrolls sideways and what you tap is at least 44 px high', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/achilles');
  await page.getByRole('heading', { level: 2, name: 'Nguồn tham khảo' }).click();
  await expect(page.locator('ol.sources li').last()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  const links = page.getByRole('link', { name: /^Đọc thêm: / });
  await expect(links).toHaveCount(3);
  for (const target of [...(await links.all()), page.getByRole('button', { name: 'Mục lục' })])
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});
