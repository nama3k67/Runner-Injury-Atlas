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
  lateral: 'Mặt ngoài',
  front: 'Phía trước',
  knee: 'Cận gối',
  hip: 'Hông',
};

/** A layer toggle. The toggles sit behind the "Lớp" button on the stage (#93); open it if closed. */
const layerToggle = async (page: Page, name: string) => {
  const menu = page.getByTestId('sim-stage').getByRole('button', { name: 'Lớp', exact: true });
  if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  return page
    .getByRole('group', { name: 'Lớp hiển thị' })
    .getByRole('button', { name, exact: true });
};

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
  await expect(zone).toHaveText('TRONG VÙNG ÉP');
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
    await expect(chart.locator('path[data-active]')).toHaveAttribute('data-mode', 'down');
    await expect(page.getByTestId('gait-stance')).toHaveCount(1);
    await expect(page.getByTestId('gait-now')).toBeVisible();
    await expect(page.getByTestId('gait-msg')).toContainText('Xuống dốc');
    // ITBS keeps its zone readout through the stride (#160).
    await expect(page.getByTestId('sim-zone')).toBeVisible();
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

  test('the chart legend picks the run mode, in sync with the panel', async ({ page }) => {
    const panel = page.getByRole('group', { name: 'Xem gối khi chạy' });
    const legend = page.getByTestId('gait-chart').getByRole('group');
    const down = legend.getByRole('button', { name: 'Xuống dốc', exact: true });
    await expect(down).toHaveAttribute('aria-pressed', 'false');

    await down.click();
    await expect(down).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByRole('button', { name: 'Xuống dốc', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByTestId('gait-now')).toBeVisible();

    await panel.getByRole('button', { name: 'Chạy nhanh', exact: true }).click();
    await expect(legend.getByRole('button', { name: 'Chạy nhanh', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(down).toHaveAttribute('aria-pressed', 'false');
  });

  test('with no run mode the chart highlights the flat curve and stays still', async ({ page }) => {
    const chart = page.getByTestId('gait-chart');
    await expect(chart).toHaveAttribute('data-mode', 'manual');
    await expect(chart.locator('path[data-active]')).toHaveAttribute('data-mode', 'flat');
    await expect(page.getByTestId('gait-touchdown')).toBeVisible();
    await expect(page.getByTestId('gait-verdict')).toContainText('trong vùng ép');
    // Highlighting is not playing: no moving point, and the knee readout does not change.
    await expect(page.getByTestId('gait-now')).toHaveCount(0);
    const knee = page.getByTestId('sim-knee');
    const still = await knee.textContent();
    await page.waitForTimeout(500);
    await expect(knee).toHaveText(still ?? '');
  });

  test('the red zone covers only the stance of the highlighted mode', async ({ page }) => {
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
    await chart.getByRole('group').getByRole('button', { name: 'Chạy nhanh', exact: true }).click();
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

test('the gait chart labels the stride on its X axis', async ({ page }) => {
  await page.goto('/itbs');
  const axis = page.getByTestId('gait-axis');
  for (const name of ['Tiếp đất', 'Nhấc chân', 'Tiếp đất kế']) {
    await expect(axis.getByText(name, { exact: true })).toBeVisible();
  }
});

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

  const centre = async (page: import('@playwright/test').Page) => {
    // The section menu above the scene (#76) can push its centre below a 720 px viewport.
    const canvas = page.getByTestId('sim-stage').locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    if (!box) throw new Error('canvas has no box');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  const tab = (page: import('@playwright/test').Page, name: string) =>
    page.getByRole('tablist', { name: 'Bảng mô phỏng' }).getByRole('tab', { name });

  test('a click opens the term in the side panel, related terms open from it, and it can be cleared', async ({
    page,
  }, info) => {
    await expect(tab(page, 'Điều khiển')).toHaveAttribute('aria-selected', 'true');
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);

    const panel = page.getByTestId('term-panel');
    await expect(tab(page, 'Mục từ')).toHaveAttribute('aria-selected', 'true');
    await expect(panel).toBeVisible();
    // Side by side on desktop: the reader sees the term without scrolling (v0.3 stacks on phones).
    if (info.project.name === 'desktop') await expect(panel.getByRole('heading')).toBeInViewport();
    const first = await panel.getByRole('heading').textContent();
    await expect(panel.getByText(/^Vai trò trong /)).toBeVisible();

    const related = panel
      .getByRole('navigation', { name: 'Thuật ngữ liên quan' })
      .getByRole('button');
    const target = await related.first().textContent();
    await related.first().click();
    await expect(panel.getByRole('heading')).toHaveText(target ?? '');
    expect(target).not.toBe(first);

    // A related term applies its scene hint: camera preset and pose.
    const hint = termByName.get(target ?? '')?.injuries.itbs?.scene;
    const views = page.getByRole('group', { name: 'Góc nhìn' });
    if (hint?.camera) {
      await expect(
        views.getByRole('button', { name: VIEW_LABEL[hint.camera], exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
    }
    if (hint?.kneeAngle !== undefined) {
      await expect(page.getByTestId('sim-knee')).toHaveText(`${hint.kneeAngle}°`);
    }

    await panel.getByRole('button', { name: 'Bỏ chọn' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId('term-hint')).toBeVisible();

    await tab(page, 'Điều khiển').click();
    await expect(page.getByLabel('Góc gập gối')).toBeVisible();
  });

  test('hovering names the structure where the pointer stops, with a pointer cursor', async ({
    page,
  }) => {
    const canvas = page.getByTestId('sim-stage').locator('canvas');
    const tip = page.getByTestId('sim-tip');
    await expect(canvas).toHaveCSS('cursor', 'grab');
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);
    const name = await page.getByTestId('term-panel').getByRole('heading').textContent();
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
    await expect(tab(page, 'Điều khiển')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('term-panel')).toHaveCount(0);
  });

  test('structures in hidden layers cannot be picked', async ({ page }) => {
    for (const name of ['Xương', 'Cơ', 'Dải chậu chày', 'Lớp mỡ']) {
      await (await layerToggle(page, name)).click();
    }
    const { x, y } = await centre(page);
    await page.mouse.click(x, y);
    await expect(tab(page, 'Điều khiển')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('term-panel')).toHaveCount(0);
  });

  test('camera preset buttons show which view is chosen', async ({ page }) => {
    const views = page.getByRole('group', { name: 'Góc nhìn' });
    const lateral = views.getByRole('button', { name: 'Mặt ngoài', exact: true });
    const knee = views.getByRole('button', { name: 'Cận gối', exact: true });
    await expect(lateral).toHaveAttribute('aria-pressed', 'true');
    await knee.click();
    await expect(knee).toHaveAttribute('aria-pressed', 'true');
    await expect(lateral).toHaveAttribute('aria-pressed', 'false');
  });

  test('labels name the structures, follow the zoom, the layers and the Nhãn toggle', async ({
    page,
  }, info) => {
    const toggle = await layerToggle(page, 'Nhãn');
    const label = (text: string) => page.locator('.lbl', { hasText: text });

    // Phones start without labels (v0.3); desktop starts with them.
    if (info.project.name === 'mobile') {
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(label('Dải chậu chày')).toBeHidden();
      await toggle.click();
    }
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    // From afar: big structures only.
    await expect(label('Dải chậu chày')).toBeVisible();
    await expect(label('Lớp mỡ')).toBeHidden();

    // Up close: the landmarks appear.
    await page
      .getByRole('group', { name: 'Góc nhìn' })
      .getByRole('button', { name: 'Cận gối' })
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

  test('a run mode shows how to read it instead of the angle text', async ({ page }) => {
    const box = page.getByTestId('sim-insight');
    const modes = page.getByRole('group', { name: 'Xem gối khi chạy' });
    const flat = modes.getByRole('button', { name: 'Đường phẳng', exact: true });
    await flat.click();
    await expect(box).toContainText('Đang mô phỏng: đường phẳng, pace dễ.');
    await expect(box).toContainText('Bấm lại "Đường phẳng" hoặc kéo góc gối để dừng.');
    await expect(box).not.toContainText('Tay');
    // ITBS names the moment to watch and keeps its meter through the stride (#157).
    await expect(box).toContainText(
      'Hãy để ý lúc tiếp đất (đầu chu kỳ) gối đang ở đâu so với vùng ép.',
    );
    await expect(page.getByTestId('sim-compression')).toBeVisible();

    await flat.click();
    await expect(box).not.toContainText('Đang mô phỏng');
  });
});
