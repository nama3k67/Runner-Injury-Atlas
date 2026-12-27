import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

interface SectionsFile {
  mechanism: { title: string };
}
// The mechanism names itself in the content; the template names the other sections.
const sections = JSON.parse(
  readFileSync(join(process.cwd(), '../../content/injuries/itbs/sections.json'), 'utf8'),
) as SectionsFile;
const titles = [
  'Triệu chứng',
  'Khi nào cần đi khám',
  'Dễ nhầm với',
  'Vì sao runner bị',
  sections.mechanism.title,
  'Phục hồi',
  'Hiểu lầm phổ biến',
  'Nguồn tham khảo',
];

test('the long-form sections are in the prerendered HTML', async ({ request }) => {
  const html = await (await request.get('/itbs')).text();
  for (const title of titles) expect(html).toContain(`>${title}</h2>`);
});

test('the long-form sections render with numbered source links', async ({ page }) => {
  await page.goto('/itbs');
  for (const title of titles) {
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
  }
  // Sections start collapsed (#76); following a source link opens the sources.
  await page
    .getByRole('heading', { level: 2, name: sections.mechanism.title, exact: true })
    .click();
  const ref = page.locator('section[aria-labelledby="co-che"] sup a').first();
  const target = await ref.getAttribute('href');
  expect(target).toMatch(/^#r\d+$/);
  await ref.click();
  await expect(page.locator(`ol.sources li${target}`)).toBeVisible();
});

test('sources cited together read "1,2", not "12"', async ({ page }) => {
  await page.goto('/itbs');
  // The mechanism intro cites two sources in a row.
  const intro = page.locator('section[aria-labelledby="co-che"] p').first();
  await expect(intro.locator('sup')).toHaveCount(2);
  await expect(intro.locator('sup').nth(1)).toHaveText(/^,\d+$/);
});

for (const slug of ['itbs', 'pfps']) {
  test(`no raw citation marker is left in the ${slug} page text`, async ({ page }) => {
    await page.goto(`/${slug}`);
    // All text in the page, collapsed sections included; scripts carry the raw content on purpose.
    const raw = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) =>
          n.parentElement?.closest('script, style')
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT,
      });
      const found: string[] = [];
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent ?? '';
        if (text.includes('[^')) found.push(text.trim().slice(-60));
      }
      return found;
    });
    expect(raw).toEqual([]);
  });
}

test('a rehab phase goal cites its sources as links', async ({ page }) => {
  await page.goto('/pfps');
  await page.getByRole('heading', { level: 2, name: 'Phục hồi' }).click();
  const goal = page.locator('ol.phases > li').first().locator('h3 + p');
  await expect(goal.locator('sup a[href="#r29"]')).toBeVisible();
});
