import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

// The short pages (INJ-7): every injury without a rehab plan, whatever its content. One with a
// simulation (ADR 0021) keeps the four parts; its 3D is tested in contact.spec.ts.
const PARTS = ['Đau ở đâu, lúc nào', 'Dễ nhầm với', 'Khi nào cần đi khám', 'Nên làm gì, tránh gì'];
const INJURIES = join(process.cwd(), '../../content/injuries');
const PAGES = readdirSync(INJURIES)
  .filter((slug) => !existsSync(join(INJURIES, slug, 'rehab.json')))
  .map((slug) => {
    const { title } = JSON.parse(readFileSync(join(INJURIES, slug, 'injury.json'), 'utf8'));
    const text = readFileSync(join(INJURIES, slug, 'sections.json'), 'utf8');
    const sim = join(INJURIES, slug, 'simulation.json');
    const hasSim = existsSync(sim);
    const citing = (hasSim ? readFileSync(sim, 'utf8') : '') + text;
    return {
      slug,
      hasSim,
      title: title as { plain: string; vi: string },
      cited: [...new Set([...citing.matchAll(/\[\^(r\d+)\]/g)].map((m) => m[1]))],
      links: (JSON.parse(text).symptoms.differential as { readMore?: { url: string } }[]).flatMap(
        (d) => d.readMore?.url ?? [],
      ),
    };
  });

test('there are short pages to check', () => {
  expect(PAGES.map((p) => p.slug)).toContain('achilles');
});

for (const { slug, hasSim, title, cited, links: urls } of PAGES) {
  test(`home opens /${slug}${hasSim ? '' : ', which never downloads the 3D model'}`, async ({
    page,
  }) => {
    const model: string[] = [];
    page.on('request', (r) => {
      if (/\/anatomy\/|AnatomyScene|narration|\.glb/.test(r.url())) model.push(r.url());
    });
    await page.goto('/');
    await page.getByRole('link', { name: title.vi, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title.plain);
    await page.goto(`/${slug}`, { waitUntil: 'networkidle' });
    for (const name of PARTS)
      await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
    if (hasSim) return;
    await expect(page.getByTestId('sim-stage')).toHaveCount(0);
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(model).toEqual([]);
  });

  test(`/${slug}: a source number opens the sources, only those it cites, from 1`, async ({
    page,
  }) => {
    await page.goto(`/${slug}`);
    const numbers = await page
      .locator('main sup a')
      .evaluateAll((as) => as.map((a) => Number(a.textContent)));
    expect([...new Set(numbers)].sort((a, b) => a - b)).toEqual(cited.map((_, i) => i + 1));
    await page.getByRole('region', { name: PARTS[2] }).locator('sup a').first().click();
    const items = page.locator('ol.sources li');
    await expect(items.first()).toBeVisible();
    const ids = await items.evaluateAll((els) => els.map((el) => el.id));
    expect([...ids].sort()).toEqual([...cited].sort());
  });

  test(`/${slug} at 375 px: nothing scrolls sideways and what you tap is at least 44 px high`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${slug}`);
    await page.getByRole('heading', { level: 2, name: 'Nguồn tham khảo' }).click();
    await expect(page.locator('ol.sources li').last()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    const links = page.getByRole('link', { name: /^Đọc thêm: / });
    expect(await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(urls);
    for (const target of [...(await links.all()), page.getByRole('button', { name: 'Mục lục' })])
      expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
}
