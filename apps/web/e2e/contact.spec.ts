import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// The Achilles simulation (#253): a foot contact drives it, not the knee (ADR 0021).
const sim = JSON.parse(
  readFileSync(join(process.cwd(), '../../content/injuries/achilles/simulation.json'), 'utf8'),
);
/** Content text as the page shows it: no bold marks, no source marks. */
const plain = (text: string) => text.replace(/\[\^r\d+\]|\*\*/g, '');
const ready = async (page: Page) => {
  await page.goto('/achilles');
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};
const slider = (page: Page) => page.getByRole('slider', { name: 'Một lần chân chạm đất' });
const way = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Bạn đang' }).getByRole('button', { name, exact: true });
const pull = async (page: Page) => Number(await page.getByTestId('sim-pull').getAttribute('value'));
/** The words of a block, without its source numbers. */
const words = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    for (const sup of copy.querySelectorAll('sup')) sup.remove();
    return copy.textContent;
  });

test('the panel has three ways of moving, one slider, one bar, and nothing about the knee', async ({
  page,
}) => {
  await ready(page);
  const panel = page.getByTestId('sim-panel');
  await expect(panel.getByRole('group', { name: 'Bạn đang' }).getByRole('button')).toHaveText([
    'Đi bộ',
    'Chạy chậm',
    'Chạy nhanh',
  ]);
  await expect(panel.getByRole('slider')).toHaveCount(1);
  await expect(panel.locator('meter')).toHaveCount(1);
  await expect(page.getByTestId('gait-chart')).toHaveCount(0);
  await expect(page.getByText(/gối khi chạy|Góc gập gối|sụp hông/)).toHaveCount(0);
});

test('the slider and the way of moving change the bar, the text and the name over the scene', async ({
  page,
}) => {
  test.slow(); // More scene actions than the 30 s budget fits on CI (docs/lessons.md, L2).
  await ready(page);
  expect(await pull(page)).toBe(0);
  for (const [at, moment] of [
    ['0', sim.moments.land],
    ['30', sim.moments.load],
    ['60', sim.moments.peak],
    ['100', sim.moments.push],
  ] as const) {
    await slider(page).fill(at);
    expect(await words(page, 'sim-moment')).toBe(`${moment.title}. ${plain(moment.text)}`);
    await expect(page.getByTestId('sim-zone')).toHaveText(moment.title);
    await expect(slider(page)).toHaveAttribute('aria-valuetext', moment.title);
  }
  expect(await pull(page)).toBe(0);

  await slider(page).fill('60');
  const slow = await pull(page);
  expect(await words(page, 'sim-way')).toBe(`${sim.ways.slow.pace}. ${plain(sim.ways.slow.text)}`);
  await way(page, 'Chạy nhanh').click();
  await expect(way(page, 'Chạy nhanh')).toHaveAttribute('aria-pressed', 'true');
  expect(await pull(page)).toBeGreaterThan(slow);
  expect(await words(page, 'sim-way')).toBe(`${sim.ways.fast.pace}. ${plain(sim.ways.fast.text)}`);
  await way(page, 'Đi bộ').click();
  expect(await pull(page)).toBeLessThan(slow);
  expect(await words(page, 'sim-way')).toBe(`${sim.ways.walk.pace}. ${plain(sim.ways.walk.text)}`);
  // One mark for walking, and one for the chosen way when it is another.
  await expect(page.getByTestId(/^sim-pull-mark-/)).toHaveText(['Đi bộ']);
  await way(page, 'Chạy chậm').click();
  await expect(page.getByTestId(/^sim-pull-mark-/)).toHaveText(['Đi bộ', 'Chạy chậm']);
});

test('play moves the contact on, and touching the slider stops it', async ({ page }) => {
  await ready(page);
  const play = page.getByRole('button', { name: 'Xem chuyển động' });
  await play.click();
  await expect.poll(async () => Number(await slider(page).inputValue())).toBeGreaterThan(3);
  await slider(page).fill('30');
  await expect(play).toBeVisible();
  await expect(slider(page)).toHaveValue('30');
});

test('the four labels show from the start, and the reader can hide them', async ({ page }) => {
  await ready(page);
  const labels = page.locator('.labels .lbl:visible');
  await expect(labels).toHaveCount(4);
  expect((await labels.allTextContents()).sort()).toEqual(
    ['Bắp chân', 'Chỗ hay đau', 'Gân Achilles', 'Xương gót'].sort(),
  );
  await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click();
  await page.getByRole('button', { name: 'Nhãn', exact: true }).click();
  await expect(labels).toHaveCount(0);
});

for (const viewport of [
  { width: 1280, height: 900 },
  { width: 375, height: 812 },
]) {
  test(`${viewport.width} px: every label stays in the frame, clear of the buttons, all through the contact`, async ({
    page,
  }) => {
    test.slow(); // Eight poses on the scene (docs/lessons.md, L2).
    await page.setViewportSize(viewport);
    await ready(page);
    // One read of the page for each pose: on CI every call waits for a frame.
    const boxes = () =>
      page.evaluate(async () => {
        // The labels move with the next frames.
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const box = (el: Element | null) => {
          if (!el) throw new Error('a part of the frame is not on the page');
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return { left, right, top, bottom };
        };
        return {
          stage: box(document.querySelector('.stage')),
          buttons: box(document.querySelector('.hud fieldset + *')),
          readout: box(document.querySelector('[data-testid=sim-zone]')),
          labels: [...document.querySelectorAll('.labels .lbl')].map((el) => ({
            text: el.textContent,
            box: box(el),
          })),
        };
      });
    for (const name of ['Đi bộ', 'Chạy chậm']) {
      await way(page, name).click();
      for (const at of ['0', '30', '60', '100']) {
        await slider(page).fill(at);
        const { stage, buttons, readout, labels } = await boxes();
        expect(labels).toHaveLength(4);
        for (const { text, box } of labels) {
          const where = `${text}, ${name} at ${at}`;
          expect(box.left, where).toBeGreaterThanOrEqual(stage.left);
          expect(box.right, where).toBeLessThanOrEqual(stage.right);
          expect(box.bottom, where).toBeLessThanOrEqual(stage.bottom);
          expect(box.top, where).toBeGreaterThanOrEqual(buttons.bottom);
          const apart =
            box.right <= readout.left ||
            box.left >= readout.right ||
            box.bottom <= readout.top ||
            box.top >= readout.bottom;
          expect(apart, `${where}: clear of the moment's name`).toBe(true);
        }
      }
    }
  });
}

test('why it hurts stands under the simulation, word for word, with its sources', async ({
  page,
}) => {
  await page.goto('/achilles');
  const why = page.getByTestId('sim-why');
  await expect(why.getByRole('heading')).toHaveText('Vậy vì sao đau?');
  expect(await words(page, 'sim-why')).toContain(
    'Mỗi bước chạy, gân bị kéo một lần. Hôm nào chạy nhiều hơn hẳn mọi ngày, gân chưa quen nên có thể bị đau. Vì vậy mỗi lần chỉ nên tăng một chút.',
  );
  await expect(why.locator('p').first().locator('sup a')).toHaveCount(3);
  await expect(why).toContainText('minh họa, không phải số đo');
});

test('only this page downloads the lower leg, and it downloads no other model', async ({
  page,
}) => {
  const files: string[] = [];
  page.on('request', (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.endsWith('.glb')) files.push(pathname);
  });
  await ready(page);
  expect([...new Set(files)]).toEqual(['/anatomy/achilles-right.glb']);
});

test('without WebGL: the message, no 3D controls, and the text still follows the slider', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string) {
      return id.startsWith('webgl') ? null : Reflect.apply(original, this, [id]);
    } as typeof original;
  });
  await page.goto('/achilles');
  const stage = page.getByTestId('sim-stage');
  await expect(stage.getByRole('alert')).toHaveText('Trình duyệt này không chạy được mô hình 3D.');
  await expect(stage.getByRole('button')).toHaveCount(0);
  await expect(stage.locator('img')).toHaveCount(0);
  await slider(page).fill('60');
  expect(await words(page, 'sim-moment')).toContain(sim.moments.peak.title);
  await expect(page.getByTestId('sim-why')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Đau ở đâu, lúc nào' })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}, 375 px: nothing scrolls sideways, in any way of moving`, async ({ page }) => {
    test.slow(); // Three ways of moving on the scene (docs/lessons.md, L2).
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.setViewportSize({ width: 375, height: 812 });
    await ready(page);
    if (theme === 'dark') await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    for (const name of ['Đi bộ', 'Chạy chậm', 'Chạy nhanh']) {
      await way(page, name).click();
      await slider(page).fill('60');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      const card = await page.getByTestId('sim-insight-card').boundingBox();
      for (const mark of await page.getByTestId(/^sim-pull-mark-/).all()) {
        const label = await mark.locator('span').last().boundingBox();
        expect(label?.x).toBeGreaterThanOrEqual(card?.x ?? Infinity);
        expect((label?.x ?? Infinity) + (label?.width ?? 0)).toBeLessThanOrEqual(
          (card?.x ?? 0) + (card?.width ?? 0),
        );
      }
    }
  });
}
