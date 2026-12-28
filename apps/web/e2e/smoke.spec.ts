import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('home lists injuries and links to the ITBS page', async ({ page }) => {
  await page.goto('/');
  await page
    .getByTestId('injury-list')
    .getByRole('link', { name: /dải chậu chày/ })
    .click();
  await expect(page).toHaveURL(/\/itbs$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đau mặt ngoài gối');
});

test('fonts are served by the app, with Vietnamese glyphs, never by Google (#23)', async ({
  page,
}) => {
  const google: string[] = [];
  page.on('request', (r) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) google.push(r.url());
  });
  await page.goto('/itbs');
  const loaded = await page.evaluate(async () => {
    // Vietnamese text in each family, so the vietnamese unicode-range subset has to load.
    await Promise.all([
      document.fonts.load('600 16px "Be Vietnam Pro"', 'Hội chứng'),
      document.fonts.load('400 16px "JetBrains Mono"', 'Góc gối'),
    ]);
    return [...document.fonts]
      .filter((f) => f.status === 'loaded')
      .map((f) => `${f.family.replaceAll('"', '')} ${f.display} ${f.unicodeRange.toLowerCase()}`);
  });
  // `swap`: text shows in the fallback font while the file loads.
  expect(loaded.length).toBeGreaterThan(0);
  for (const f of loaded) expect(f).toContain(' swap ');
  const vietnamese = (family: string) =>
    loaded.some((f) => f.startsWith(family) && f.includes('u+1ea0-1ef9'));
  expect(vietnamese('Be Vietnam Pro')).toBe(true);
  expect(vietnamese('JetBrains Mono')).toBe(true);
  expect(google).toEqual([]);
});

test('a Tailwind utility beats a conflicting rule in styles.css (ADR 0018)', async ({ page }) => {
  await page.goto('/');
  // `.side` sets padding 16px in styles.css; `px-3` (12px) is a utility the app already uses.
  const padding = await page.evaluate(() => {
    const el = document.createElement('span');
    el.className = 'side px-3';
    document.body.append(el);
    const { paddingLeft, paddingTop } = getComputedStyle(el);
    el.remove();
    return { paddingLeft, paddingTop };
  });
  expect(padding).toEqual({ paddingLeft: '12px', paddingTop: '16px' });
});

for (const slug of ['itbs', 'pfps']) {
  const injury = JSON.parse(
    readFileSync(join(process.cwd(), `../../content/injuries/${slug}/injury.json`), 'utf8'),
  ) as { title: { plain: string; vi: string }; summary: string };

  test(`${slug}: opens with the medical name, the plain title and a short lead (#196)`, async ({
    page,
  }) => {
    await page.goto(`/${slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(injury.title.plain);
    await expect(page.getByText(injury.title.vi, { exact: true })).toBeVisible();
    await expect(page.getByText(injury.summary, { exact: true })).toBeVisible();
    // The guide allows a lead of at most three sentences.
    expect(injury.summary.split(/[.!?](?:\s|$)/).filter(Boolean).length).toBeLessThanOrEqual(3);
  });

  test(`${slug}: says who wrote it, claims no review and asks the API nothing (INJ-8)`, async ({
    page,
    request,
  }) => {
    // In the prerendered HTML, so it is there without JavaScript.
    const html = await (await request.get(`/${slug}`)).text();
    expect(html).toContain('do một runner tự tìm hiểu viết');
    const api: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/') || r.url().includes('/reviews')) api.push(r.url());
    });
    await page.goto(`/${slug}`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('page-note')).toContainText('do một runner tự tìm hiểu viết');
    const text = (await page.locator('body').textContent())?.toLowerCase();
    expect(text).not.toContain('bản nháp');
    expect(text).not.toContain('đã duyệt');
    expect(api).toEqual([]);
  });
}

test('every page names the site icon in each size, and each file is an image (#193)', async ({
  page,
  request,
}) => {
  for (const path of ['/', '/itbs']) {
    await page.goto(path);
    const links = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
    expect(links).toEqual(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png']);
    const manifest = await request.get(
      (await page.locator('link[rel="manifest"]').getAttribute('href')) ?? '',
    );
    const { icons } = (await manifest.json()) as { icons: { src: string }[] };
    expect(icons).toHaveLength(2);
    for (const href of [...links, ...icons.map((i) => i.src)]) {
      const file = await request.get(href);
      expect(file.status(), href).toBe(200);
      expect(file.headers()['content-type'], href).toMatch(/^image\//);
    }
  }
});

test('the site is called Runner Atlas in the header, the title and on a phone (#193)', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Runner Atlas – Chấn thương chạy bộ, giải thích dễ hiểu');
  const manifest = await request.get('/site.webmanifest');
  expect(await manifest.json()).toMatchObject({ name: 'Runner Atlas', short_name: 'Runner Atlas' });
  await page.goto('/itbs');
  await expect(page).toHaveTitle(/ · Runner Atlas$/);
  await expect(page.getByRole('banner').getByRole('link')).toHaveText('Runner Atlas');
});
