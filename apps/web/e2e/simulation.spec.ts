import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

interface TermFile {
  vi: string;
  injuries: Record<string, { scene?: { camera?: string; kneeAngle?: number; hipDrop?: number } }>;
}
// Expected scene hints come from the content itself, so the test follows content edits.
const termsDir = join(process.cwd(), '../../content/terms');
const termByName = new Map(
  readdirSync(termsDir).map((f) => {
    const t = JSON.parse(readFileSync(join(termsDir, f), 'utf8')) as TermFile;
    return [t.vi, t] as const;
  }),
);
const VIEW_LABEL: Record<string, string> = {
  lateral: 'Cả chân',
  knee: 'Gối',
  hip: 'Hông',
  front: 'Phía trước',
};

/** A layer toggle. The toggles sit behind "Tùy chọn" on the stage (#200); open it if closed. */
const layerToggle = async (page: Page, name: string) => {
  const menu = page.getByTestId('sim-stage').getByRole('button', { name: 'Tùy chọn', exact: true });
  if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  return page
    .getByRole('group', { name: 'Lớp hiển thị' })
    .getByRole('button', { name, exact: true });
};

/** Call before `goto`: the browser then has no WebGL, so 3D cannot start. */
const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string) {
      return id.startsWith('webgl') ? null : Reflect.apply(original, this, [id]);
    } as typeof original;
  });

test('prerendered HTML ships a placeholder, not the 3D scene', async ({ request }) => {
  const html = await (await request.get('/itbs')).text();
  expect(html).toContain('data-testid="sim-placeholder"');
  expect(html).not.toContain('<canvas');
  expect(html).not.toContain('<iframe');
  expect(html).not.toContain('/legacy/v0.3/');
});

test('ITBS page renders the R3F scene instead of the legacy iframe', async ({ page }) => {
  await page.goto('/itbs');
  const stage = page.getByTestId('sim-stage');
  // The first scene in a fresh browser blocks the main thread for seconds (cold shader compile,
  // >5 s on CI's software GL), so wait for readiness before querying the DOM.
  await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  await expect(stage.locator('canvas')).toBeVisible();
  await expect(page.locator('#sim ~ iframe, section iframe')).toHaveCount(0);
  // v0.3 parity (#16): nothing on the page links to the frozen prototype.
  await expect(page.locator('a[href*="/legacy/v0.3/"]')).toHaveCount(0);
});

test('knee angle drives the impingement readout', async ({ page }) => {
  await page.goto('/itbs');
  // The stage only exists after hydration, so slider events reach React from here on.
  await expect(page.getByTestId('sim-stage')).toBeVisible();
  const knee = page.getByLabel('Góc gập gối');
  const zone = page.getByTestId('sim-zone');
  const pressure = page.getByTestId('sim-compression');

  await expect(zone).toHaveText('Ngoài vùng ép');
  await knee.fill('25');
  await expect(page.getByTestId('sim-knee')).toHaveText('25°');
  await expect(zone).toHaveText('Trong vùng ép');
  await expect(pressure).not.toHaveText('0%');

  await knee.fill('0');
  await expect(zone).toHaveText('Ngoài vùng ép');
  await expect(pressure).toHaveText('0%');
});

test.describe('run modes', () => {
  // A dozen scene actions while the stride animates: about 1.5 s each on CI's software GL, plus
  // the first-load stall (lessons.md L1, L2).
  test.slow();
  test.beforeEach(async ({ page }) => {
    await page.goto('/itbs');
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
  });

  test('a run mode drives the knee along its curve, and pressing it again stops it', async ({
    page,
  }) => {
    const modes = page.getByRole('group', { name: 'Xem gối khi chạy' });
    const down = modes.getByRole('button', { name: 'Xuống dốc', exact: true });
    const knee = page.getByTestId('sim-knee');
    const chart = page.getByTestId('gait-chart');
    await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
    await expect(page.getByTestId('gait-now')).toHaveCount(0);

    await down.click();
    await expect(down).toHaveAttribute('aria-pressed', 'true');
    await expect(chart).toHaveAttribute('data-mode', 'down');
    await expect(page.getByTestId('gait-curve')).toHaveCount(1);
    await expect(page.getByTestId('gait-curve')).toHaveAttribute('data-mode', 'down');
    await expect(page.getByTestId('gait-stance')).toHaveCount(1);
    await expect(page.getByTestId('gait-now')).toBeVisible();
    await expect(page.getByTestId('gait-verdict')).toContainText('Xuống dốc');
    // ITBS keeps its zone readout through the stride (#160).
    await expect(page.getByTestId('sim-zone')).toBeVisible();
    // The dot follows the stride.
    const dot = page.getByTestId('gait-now');
    const from = await dot.getAttribute('cx');
    await expect.poll(() => dot.getAttribute('cx')).not.toBe(from);
    // The knee keeps moving through the stride.
    const seen = new Set<string>();
    await expect
      .poll(async () => seen.add((await knee.textContent()) ?? '').size, { timeout: 10_000 })
      .toBeGreaterThan(3);

    await down.click();
    await expect(down).toHaveAttribute('aria-pressed', 'false');
    await expect(chart).toHaveAttribute('data-mode', 'manual');
    await expect(page.getByTestId('gait-now')).toHaveCount(0);
    const stopped = await knee.textContent();
    // Nothing should change, so there is no event to wait for: watch for half a second.
    await page.waitForTimeout(500);
    await expect(knee).toHaveText(stopped ?? '');

    // The slider has control again.
    await page.getByLabel('Góc gập gối').fill('25');
    await expect(knee).toHaveText('25°');
  });

  test('with no run mode the chart draws only the first curve and stays still', async ({
    page,
  }) => {
    const chart = page.getByTestId('gait-chart');
    await expect(chart).toHaveAttribute('data-mode', 'manual');
    await expect(page.getByTestId('gait-curve')).toHaveCount(1);
    await expect(page.getByTestId('gait-curve')).toHaveAttribute('data-mode', 'flat');
    await expect(page.getByTestId('gait-touchdown')).toBeVisible();
    await expect(page.getByTestId('gait-verdict')).toContainText('trong vùng ép');
    // Drawn is not playing: no moving point, and the knee readout does not change.
    await expect(page.getByTestId('gait-now')).toHaveCount(0);
    const knee = page.getByTestId('sim-knee');
    const still = await knee.textContent();
    await page.waitForTimeout(500);
    await expect(knee).toHaveText(still ?? '');
  });

  test('the red zone covers only the stance of the drawn mode', async ({ page }) => {
    const chart = page.getByTestId('gait-chart');
    const zone = page.getByTestId('gait-zone');
    const stance = page.getByTestId('gait-stance');
    const sameSpan = async () => {
      const [z, s] = await Promise.all([zone.boundingBox(), stance.boundingBox()]);
      expect(z).not.toBeNull();
      expect(s).not.toBeNull();
      expect(z?.x).toBeCloseTo(s?.x ?? Number.NaN, 0);
      expect(z?.width).toBeCloseTo(s?.width ?? Number.NaN, 0);
      return s?.width ?? 0;
    };
    const flatWidth = await sameSpan();
    // Fast running has the shortest stance in the content, so the band must shrink with it.
    await page
      .getByRole('group', { name: 'Xem gối khi chạy' })
      .getByRole('button', { name: 'Chạy nhanh', exact: true })
      .click();
    await expect(chart).toHaveAttribute('data-mode', 'fast');
    expect(await sameSpan()).toBeLessThan(flatWidth);
  });

  test('moving the knee slider during a run mode stops it', async ({ page }) => {
    const modes = page.getByRole('group', { name: 'Xem gối khi chạy' });
    const fast = modes.getByRole('button', { name: 'Chạy nhanh', exact: true });
    await fast.click();
    await expect(fast).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Góc gập gối').fill('10');
    await expect(fast).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('gait-chart')).toHaveAttribute('data-mode', 'manual');
    await expect(page.getByTestId('sim-knee')).toHaveText('10°');
  });
});

for (const slug of ['itbs', 'pfps']) {
  test(`${slug}: one curve with its meaning in words, readable text at both widths (#201)`, async ({
    page,
  }) => {
    test.slow();
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`/${slug}`);
      const chart = page.getByTestId('gait-chart');
      const svg = chart.getByRole('img');
      // Before a choice: the injury's first run mode, and nothing else.
      const curve = page.getByTestId('gait-curve');
      await expect(curve).toHaveCount(1);
      await expect(curve).toHaveAttribute('data-mode', 'flat');
      await expect(page.getByTestId('gait-swing')).toHaveAttribute('stroke-dasharray', /\d/);
      await expect(chart.getByRole('button')).toHaveCount(0);
      await expect(chart.locator('figcaption')).toContainText(/Dải đỏ là vùng/);
      await expect(chart.locator('figcaption')).toContainText('minh họa, không phải số đo');
      await expect(svg).toHaveAttribute('aria-label', /đường phẳng: tiếp đất ở khoảng \d+ độ/);

      for (const name of ['Xuống dốc', ...(slug === 'itbs' ? ['Chạy nhanh'] : [])]) {
        // Drawn 1:1, so 13 px is 13 px; no label is cut off or lies over another.
        const text = () =>
          svg.evaluate((el) => {
            const box = el.getBoundingClientRect();
            const rects = [...el.querySelectorAll('text')].map((t) => t.getBoundingClientRect());
            const cut = rects.some((r) => r.left < box.left || r.right > box.right + 0.5);
            const over = rects.some((a, i) =>
              rects.some(
                (b, k) =>
                  k > i &&
                  a.left < b.right &&
                  b.left < a.right &&
                  a.top < b.bottom - 3 &&
                  b.top < a.bottom - 3,
              ),
            );
            const scale = box.width / (el as unknown as SVGSVGElement).viewBox.baseVal.width;
            return { cut, over, px: parseFloat(getComputedStyle(el).fontSize) * scale };
          });
        await expect.poll(async () => (await text()).px).toBeCloseTo(13, 1);
        expect(await text()).toMatchObject({ cut: false, over: false });
        await page
          .getByRole('group', { name: 'Xem gối khi chạy' })
          .getByRole('button', { name, exact: true })
          .click();
        await expect(curve).toHaveCount(1);
        await expect(svg).toHaveAttribute('aria-label', new RegExp(name.toLowerCase()));
        expect(await text()).toMatchObject({ cut: false, over: false });
      }
    }
  });
}

test('layer buttons toggle and report their state', async ({ page }) => {
  await page.goto('/itbs');
  await expect(page.getByTestId('sim-stage')).toBeVisible();
  for (const name of ['Xương', 'Cơ', 'Dải chậu chày', 'Lớp mỡ']) {
    await expect(await layerToggle(page, name)).toHaveAttribute('aria-pressed', 'true');
  }

  const muscle = await layerToggle(page, 'Cơ');
  await muscle.click();
  await expect(muscle).toHaveAttribute('aria-pressed', 'false');
  await muscle.click();
  await expect(muscle).toHaveAttribute('aria-pressed', 'true');
});

test('the fibre tension view starts off and toggles', async ({ page }) => {
  await page.goto('/itbs');
  await expect(page.getByTestId('sim-stage')).toBeVisible();
  const toggle = await layerToggle(page, 'Sợi căng');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});

test('the page says which 3D parts are illustrations, even before the scene loads', async ({
  request,
}) => {
  const html = await (await request.get('/itbs')).text();
  expect(html).toContain('Lớp mỡ, sợi Kaplan và mũi tên là phần minh họa thêm');
});

test.describe('picking a structure in the 3D scene', () => {
  // Every action waits on a rendered frame, about 1–1.7 s each on CI's software GL (lessons.md).
  test.slow();
  // The camera frames the whole leg from the lateral side, so the centre of the canvas is on the thigh.
  test.beforeEach(async ({ page }) => {
    await page.goto('/itbs');
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
  });

  const centre = async (page: Page) => {
    // The section menu above the scene (#76) can push its centre below a 720 px viewport.
    const canvas = page.getByTestId('sim-stage').locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    if (!box) throw new Error('canvas has no box');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  /** A picked structure takes the controls' place in the panel. */
  const controls = (page: Page) => page.getByLabel('Góc gập gối');

  test('a click opens the term in the side panel, related terms open from it, and it can be cleared', async ({
    page,
  }, info) => {
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);

    const panel = page.getByTestId('term-panel');
    await expect(panel).toBeVisible();
    await expect(controls(page)).toHaveCount(0);
    // Side by side on desktop: the reader sees the term without scrolling (v0.3 stacks on phones).
    if (info.project.name === 'desktop') {
      await expect(panel.getByRole('heading', { level: 3 })).toBeInViewport();
      // A long entry scrolls inside itself: the panel, and so the close button, stays put.
      const pane = page.getByTestId('sim-panel');
      expect(await pane.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    }
    const first = await panel.getByRole('heading', { level: 3 }).textContent();
    await expect(panel.getByText('Liên quan gì tới chấn thương này?')).toBeVisible();

    const related = panel.getByRole('navigation', { name: 'Xem tiếp' }).getByRole('button');
    const target = await related.first().textContent();
    await related.first().click();
    await expect(panel.getByRole('heading', { level: 3 })).toHaveText(target ?? '');
    expect(target).not.toBe(first);

    // A related term applies its scene hint: camera preset and pose.
    const hint = termByName.get(target ?? '')?.injuries.itbs?.scene;
    const views = page.getByRole('group', { name: 'Góc nhìn' });
    if (hint?.camera) {
      await expect(
        views.getByRole('button', { name: VIEW_LABEL[hint.camera], exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
    }
    await panel.getByRole('button', { name: 'Đóng' }).click();
    await expect(panel).toHaveCount(0);
    await expect(controls(page)).toBeVisible();
    if (hint?.kneeAngle !== undefined) {
      await expect(page.getByTestId('sim-knee')).toHaveText(`${hint.kneeAngle}°`);
    }
  });

  test('hovering names the structure where the pointer stops, with a pointer cursor', async ({
    page,
  }) => {
    const canvas = page.getByTestId('sim-stage').locator('canvas');
    const tip = page.getByTestId('sim-tip');
    await expect(canvas).toHaveCSS('cursor', 'grab');
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);
    const name = await page
      .getByTestId('term-panel')
      .getByRole('heading', { level: 3 })
      .textContent();
    await expect(tip).toBeHidden();

    // Let the click's own hover window (90 ms) close, then make two moves inside a fresh one:
    // the tooltip must follow the second, where the pointer stops.
    await page.waitForTimeout(200);
    await page.mouse.move(x - 5, y);
    await page.mouse.move(x, y);
    await expect(tip).toHaveText(name ?? '');
    await expect(canvas).toHaveCSS('cursor', 'pointer');
  });

  test('an orbit drag does not open a term', async ({ page }) => {
    const { x, y } = await centre(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(controls(page)).toBeVisible();
    await expect(page.getByTestId('term-panel')).toHaveCount(0);
  });

  test('structures in hidden layers cannot be picked', async ({ page }) => {
    for (const name of ['Xương', 'Cơ', 'Dải chậu chày', 'Lớp mỡ']) {
      await (await layerToggle(page, name)).click();
    }
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);
    await expect(controls(page)).toBeVisible();
    await expect(page.getByTestId('term-panel')).toHaveCount(0);
  });

  test('camera preset buttons show which view is chosen', async ({ page }) => {
    const views = page.getByRole('group', { name: 'Góc nhìn' });
    const lateral = views.getByRole('button', { name: 'Cả chân', exact: true });
    const knee = views.getByRole('button', { name: 'Gối', exact: true });
    await expect(lateral).toHaveAttribute('aria-pressed', 'true');
    await knee.click();
    await expect(knee).toHaveAttribute('aria-pressed', 'true');
    await expect(lateral).toHaveAttribute('aria-pressed', 'false');
  });

  test('labels name the structures, follow the zoom, the layers and the Nhãn toggle', async ({
    page,
  }) => {
    const toggle = await layerToggle(page, 'Nhãn');
    const label = (text: string) => page.locator('.lbl', { hasText: text });

    // Every screen starts without labels: they hide the parts they name.
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(label('Dải chậu chày')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    // From afar: big structures only.
    await expect(label('Dải chậu chày')).toBeVisible();
    await expect(label('Lớp mỡ')).toBeHidden();

    // Up close: the landmarks appear.
    await page
      .getByRole('group', { name: 'Góc nhìn' })
      .getByRole('button', { name: 'Gối', exact: true })
      .click();
    await expect(label('Lớp mỡ')).toBeVisible();

    await (await layerToggle(page, 'Lớp mỡ')).click();
    await expect(label('Lớp mỡ')).toBeHidden();
    await expect(label('Dải chậu chày')).toBeVisible();

    await (await layerToggle(page, 'Nhãn')).click();
    await expect(label('Dải chậu chày')).toBeHidden();
  });
});

test.describe('insight box (#89)', () => {
  // Expected text comes from the content, so the test follows content edits.
  const sim = JSON.parse(
    readFileSync(join(process.cwd(), '../../content/injuries/itbs/simulation.json'), 'utf8'),
  ) as {
    insight: { bands: { minDeg: number; text: string }[]; hipDrop: { minDeg: number } };
  };
  /** The bold lead of the band that starts at `minDeg`, e.g. "Vùng ép." */
  const lead = (minDeg: number) => {
    const text = sim.insight.bands.find((b) => b.minDeg === minDeg)?.text ?? '';
    return /\*\*(.+?)\*\*/.exec(text)?.[1] ?? `no band at ${minDeg}°`;
  };

  // A handful of slider and mode actions next to the scene (lessons.md L1, L2).
  test.slow();
  test.beforeEach(async ({ page }) => {
    await page.goto('/itbs');
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
  });

  test('explains the knee angle band, and the hip drop past its threshold', async ({ page }) => {
    const box = page.getByTestId('sim-insight');
    await expect(box).toHaveAttribute('aria-live', 'polite');
    const knee = page.getByLabel('Góc gập gối');

    await knee.fill('5');
    await expect(box).toContainText(lead(0));
    await knee.fill('25');
    await expect(box).toContainText(lead(20));
    await expect(box).not.toContainText(lead(0));
    await expect(page.getByTestId('sim-insight-hip')).toHaveCount(0);

    await page.getByLabel('Độ sụp hông bên đối diện').fill(String(sim.insight.hipDrop.minDeg));
    await expect(page.getByTestId('sim-insight-hip')).toBeVisible();
    await expect(box).toContainText(lead(20));
  });
});

test.describe('the explanation comes from simulation.json (#199)', () => {
  test.slow();
  interface SimFile {
    insight: { bands: { minDeg: number; text: string }[] };
    gait: Record<string, { explanation: string }>;
  }
  const MODE_LABEL: Record<string, string> = {
    flat: 'Đường phẳng',
    down: 'Xuống dốc',
    fast: 'Chạy nhanh',
  };
  /** The words as the page shows them, without markup, and the source numbers in order. */
  const parts = (text: string) => ({
    words: text
      .replace(/\[\^r\d+\]|\*/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
    sources: [...text.matchAll(/\[\^r(\d+)\]/g)].map((m) => `#r${m[1]}`),
  });

  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: by knee band and by run mode, with its sources`, async ({ page }) => {
      const sim = JSON.parse(
        readFileSync(join(process.cwd(), `../../content/injuries/${slug}/simulation.json`), 'utf8'),
      ) as SimFile;
      await page.goto(`/${slug}`);
      await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
        timeout: 20_000,
      });
      const box = page.getByTestId('sim-insight');
      const expectText = async (text: string) => {
        const { words, sources } = parts(text);
        await expect
          .poll(() =>
            box.evaluate((el) => {
              const copy = el.cloneNode(true) as HTMLElement;
              for (const sup of copy.querySelectorAll('sup')) sup.remove();
              return copy.textContent?.replace(/\s+/g, ' ').trim();
            }),
          )
          .toBe(words);
        expect(
          await box.locator('sup a').evaluateAll((as) => as.map((a) => a.getAttribute('href'))),
        ).toEqual(sources);
      };
      for (const band of sim.insight.bands) {
        await page.getByLabel('Góc gập gối').fill(String(band.minDeg));
        await expectText(band.text);
      }
      for (const [mode, { explanation }] of Object.entries(sim.gait)) {
        await page
          .getByRole('group', { name: 'Xem gối khi chạy' })
          .getByRole('button', { name: MODE_LABEL[mode], exact: true })
          .click();
        await expectText(explanation);
      }
    });
  }
});

test.describe('easing to a new pose (#236)', () => {
  /**
   * From 60° choose level running. Returns the start of the curve and every knee angle shown,
   * frame by frame, until the stride moves on. No 3D: the frames then come fast on CI too.
   */
  const intoRunMode = async (page: Page) => {
    await withoutWebGL(page);
    await page.goto('/itbs');
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'error');
    await page.getByLabel('Góc gập gối').fill('60');
    await expect(page.getByTestId('sim-knee')).toHaveText('60°');
    return page.evaluate(async () => {
      const get = (id: string) => document.querySelector(`[data-testid="${id}"]`);
      [...document.querySelectorAll('button')]
        .find((b) => b.textContent === 'Đường phẳng')
        ?.click();
      const seen: number[] = [];
      const startX = get('gait-touchdown')?.getAttribute('cx');
      const begun = performance.now();
      while (performance.now() - begun < 5_000) {
        await new Promise(requestAnimationFrame);
        const dot = get('gait-now');
        if (dot && dot.getAttribute('cx') !== startX) return seen;
        seen.push(Number.parseInt(get('sim-knee')?.textContent ?? '', 10));
      }
      throw new Error('the stride never started');
    });
  };
  const flatStart = (
    JSON.parse(
      readFileSync(join(process.cwd(), '../../content/injuries/itbs/simulation.json'), 'utf8'),
    ) as { gait: { flat: { keyframes: { deg: number }[] } } }
  ).gait.flat.keyframes[0]?.deg;

  test('a run mode bends the knee to the start of the stride before it plays', async ({ page }) => {
    const seen = await intoRunMode(page);
    expect(seen.at(-1)).toBe(flatStart);
    expect(seen).toEqual([...seen].sort((a, b) => b - a));
    expect(new Set(seen).size).toBeGreaterThan(3);
  });

  test('under reduced motion the stride starts at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const seen = await intoRunMode(page);
    expect(seen.filter((deg) => deg !== 60 && deg !== flatStart)).toEqual([]);
  });

  test('a term opened from another arrives at its pose, and only that one is explained', async ({
    page,
  }) => {
    test.slow(); // the 3D scene: lessons.md L1, L2
    await page.goto('/itbs');
    const stage = page.getByTestId('sim-stage');
    await expect(stage).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
    // The centre of the stage is on the thigh: the band, or the muscle that links to it.
    await stage.locator('canvas').click();
    const panel = page.getByTestId('term-panel');
    const title = panel.getByRole('heading', { level: 3 });
    await expect(title).toBeVisible();
    if ((await title.textContent()) !== 'Dải chậu chày')
      await panel.getByRole('button', { name: 'Dải chậu chày', exact: true }).click();
    await expect(title).toHaveText('Dải chậu chày');

    // Open the fat pad (25°) and close the panel at once, so the controls are back during the ease.
    const said = await page.evaluate(async () => {
      const press = (match: (b: HTMLButtonElement) => boolean) =>
        [...document.querySelectorAll<HTMLButtonElement>('[data-testid="term-panel"] button')]
          .find(match)
          ?.click();
      const frame = () => new Promise(requestAnimationFrame);
      press((b) => b.textContent === 'Lớp mỡ dưới dải chậu chày');
      await frame();
      press((b) => b.getAttribute('aria-label') === 'Đóng');
      const texts = new Set<string>();
      const begun = performance.now();
      for (let i = 0; i < 5 || performance.now() - begun < 1_500; i++) {
        await frame();
        const text = document.querySelector('[data-testid="sim-insight"]')?.textContent;
        if (text) texts.add(text);
      }
      return [...texts];
    });
    await expect(page.getByTestId('sim-knee')).toHaveText('25°');
    await expect(page.getByLabel('Góc gập gối')).toHaveValue('25');
    await expect(page.getByTestId('sim-zone')).toHaveText('Trong vùng ép');
    expect(said).toEqual([await page.getByTestId('sim-insight').textContent()]);
  });
});

test.describe('when 3D cannot start (#200)', () => {
  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: a message, and everything else still works`, async ({ page }) => {
      await withoutWebGL(page);
      await page.goto(`/${slug}`);
      const stage = page.getByTestId('sim-stage');
      await expect(stage).toHaveAttribute('data-state', 'error');
      // The picture shows the ITBS knee, so only that page has it.
      const still = stage.locator('img');
      if (slug === 'itbs')
        await expect
          .poll(() => still.evaluate((el) => (el as HTMLImageElement).naturalWidth))
          .toBeGreaterThan(0);
      else await expect(still).toHaveCount(0);
      await expect(stage.getByRole('alert')).toContainText('không chạy được mô hình 3D');
      await expect(page.getByRole('group', { name: 'Góc nhìn' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Tùy chọn' })).toHaveCount(0);
      await expect(page.getByTestId('sim-drag-hint')).toHaveCount(0);

      // The slider and the run modes still drive the explanation and the chart.
      const insight = page.getByTestId('sim-insight');
      const before = await insight.textContent();
      await page.getByLabel('Góc gập gối').fill('80');
      await expect(insight).not.toHaveText(before ?? '');
      await page
        .getByRole('group', { name: 'Xem gối khi chạy' })
        .getByRole('button', { name: 'Xuống dốc', exact: true })
        .click();
      await expect(insight).toContainText('Xuống dốc:');
      await expect(page.getByTestId('gait-curve')).toHaveAttribute('data-mode', 'down');
      await expect(page.getByTestId('gait-now')).toBeVisible();

      // Every text section can be read, and the model is still credited.
      for (const summary of await page.locator('main summary').all()) {
        const fold = summary.locator('xpath=..');
        if ((await fold.getAttribute('open')) === null) await summary.click();
        await expect(fold.locator(':scope > div')).toBeVisible();
      }
      for (const name of ['Triệu chứng', 'Khi nào cần đi khám', 'Dễ nhầm với', 'Vì sao runner bị'])
        await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
      await expect(page.getByText(/BodyParts3D © DBCLS/)).toBeVisible();
    });
  }

  test('a working scene never downloads the picture, and the model is credited', async ({
    page,
  }) => {
    const images: string[] = [];
    page.on('request', (r) => {
      if (/\.webp|stage-/.test(r.url())) images.push(r.url());
    });
    await page.goto('/itbs');
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
    expect(images).toEqual([]);
    await expect(page.getByText(/BodyParts3D © DBCLS/)).toBeVisible();
  });
});

for (const slug of ['itbs', 'pfps']) {
  test(`${slug}: the page downloads its own model's anatomy file and no other (ADR 0021)`, async ({
    page,
  }) => {
    const files: string[] = [];
    page.on('request', (r) => {
      const { pathname } = new URL(r.url());
      if (pathname.endsWith('.glb')) files.push(pathname);
    });
    await page.goto(`/${slug}`);
    await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
    expect([...new Set(files)]).toEqual(['/anatomy/leg-right.glb']);
  });
}
