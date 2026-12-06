import { expect, test } from '@playwright/test';

const API = 'http://localhost:3001/api';

test('home lists injuries and links to the ITBS page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Hội chứng dải chậu chày' }).click();
  await expect(page).toHaveURL(/\/itbs$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hội chứng dải chậu chày');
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
  // `.tag` sets padding 2px 8px in styles.css; `px-3` (12px) is a utility the app already uses.
  const padding = await page.evaluate(() => {
    const el = document.createElement('span');
    el.className = 'tag px-3';
    document.body.append(el);
    const { paddingLeft, paddingTop } = getComputedStyle(el);
    el.remove();
    return { paddingLeft, paddingTop };
  });
  expect(padding).toEqual({ paddingLeft: '12px', paddingTop: '2px' });
});

test('ITBS page renders content with numbered source links', async ({ page }) => {
  await page.goto('/itbs');
  await expect(page.locator('.phases > li')).toHaveCount(5);
  await expect(page.locator('#term-fatpad')).toContainText('Lớp mỡ');
  // The dictionary and the sources start collapsed (#76); following a source link opens them.
  await page.getByRole('heading', { level: 2, name: 'Từ điển', exact: true }).click();
  const firstRef = page.locator('#term-fatpad sup a').first();
  const target = await firstRef.getAttribute('href');
  expect(target).toMatch(/^#r\d+$/);
  await firstRef.click();
  await expect(page.locator(`ol.sources li${target}`)).toBeVisible();
});

test('unreviewed content is labelled as a draft, approval flips the badge', async ({
  page,
  request,
}, info) => {
  // The API database lives for the whole run, so this state change runs once.
  test.skip(info.project.name !== 'desktop', 'review state is shared across projects');
  const adminKey = info.config.metadata.adminKey as string;

  // The page asks the API about its own content hash; read it off that request.
  const badgeRequest = page.waitForRequest((r) => r.url().includes('/reviews/badge'));
  await page.goto('/itbs');
  const contentHash = new URL((await badgeRequest).url()).searchParams.get('contentHash');
  expect(contentHash).toMatch(/^[a-f0-9]{64}$/);
  const badge = page.getByTestId('review-badge');
  await expect(badge).toContainText('Bản nháp');

  const headers = { 'x-admin-key': adminKey };
  const round = await request.post(`${API}/reviews`, {
    headers,
    data: { injurySlug: 'itbs', contentHash },
  });
  expect(round.status()).toBe(201);
  const { id } = await round.json();
  const decision = await request.post(`${API}/reviews/${id}/decision`, {
    headers,
    data: {
      verdict: 'approved',
      reviewerName: 'E2E Reviewer',
      reviewerTitle: 'Chuyên viên vật lý trị liệu',
    },
  });
  expect(decision.status()).toBe(200);

  await page.reload();
  await expect(badge).toContainText('Đã được duyệt chuyên môn bởi E2E Reviewer');
});

test('anonymous feedback reaches the API inbox', async ({ page, request }, info) => {
  const adminKey = info.config.metadata.adminKey as string;
  const message = `Phần test Ober khó hiểu (${info.project.name}).`;
  await page.goto('/itbs');
  await page.getByRole('textbox').fill(message);
  await page.getByRole('button', { name: 'Gửi góp ý' }).click();
  await expect(page.getByRole('status')).toHaveText('Đã nhận. Cảm ơn bạn.');

  const inbox = await request.get(`${API}/feedback?injurySlug=itbs`, {
    headers: { 'x-admin-key': adminKey },
  });
  const items = (await inbox.json()) as { message: string }[];
  expect(items.map((i) => i.message)).toContain(message);
});

test('feedback shorter than the contract allows is rejected in the form', async ({ page }) => {
  await page.goto('/itbs');
  await page.getByRole('textbox').fill('ngắn');
  await page.getByRole('button', { name: 'Gửi góp ý' }).click();
  await expect(page.getByRole('status')).toHaveText('Hãy viết ít nhất 10 ký tự.');
});
