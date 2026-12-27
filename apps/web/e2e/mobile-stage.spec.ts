import { expect, type Locator, type Page, test } from '@playwright/test';

// On a stacked layout the 3D stage stays pinned near the top while the reader works the
// controls, so the model is in view while dragging the knee (#99).

const open = async (page: Page, viewport: { width: number; height: number }) => {
  await page.setViewportSize(viewport);
  await page.goto('/itbs');
  // The first load blocks the main thread; wait for the scene before measuring (lessons.md L1).
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};

/** True when nothing (such as the pinned stage) covers the element's centre. */
const uncovered = (l: Locator) =>
  l.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && (hit === el || el.contains(hit));
  });

/** Scroll so the knee slider sits just below the stage, as a reader dragging it would. */
const scrollToKnee = async (page: Page) => {
  await page.locator('.side').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => {
    const knee = document.querySelector('[data-testid="sim-panel"] input[type="range"]');
    const stage = document.querySelector('[data-testid="sim-stage"]');
    if (!knee || !stage) return;
    window.scrollBy(
      0,
      knee.getBoundingClientRect().top - stage.getBoundingClientRect().bottom - 20,
    );
  });
};

test.describe('pinned stage on a phone', () => {
  test.slow();

  test('the model, the knee slider and the insight meter are in view together', async ({
    page,
  }) => {
    await open(page, { width: 375, height: 812 });
    await scrollToKnee(page);
    const knee = page.getByRole('slider', { name: /Góc gập gối/ });
    const meter = page.getByTestId('sim-compression');
    await expect(page.getByTestId('sim-stage')).toBeInViewport({ ratio: 0.9 });
    await expect(knee).toBeInViewport();
    await expect(meter).toBeInViewport();
    expect(await uncovered(knee)).toBe(true);
    expect(await uncovered(meter)).toBe(true);

    // Dragging the knee changes what the pinned model shows.
    await knee.fill('25');
    await expect(page.getByTestId('sim-zone')).toHaveText('Trong vùng ép');
    await expect(page.getByTestId('sim-stage')).toBeInViewport({ ratio: 0.9 });
  });

  test('the pin ends with the simulation: the gait chart is never covered', async ({ page }) => {
    await open(page, { width: 375, height: 812 });
    const chart = page.getByTestId('gait-chart');
    await chart.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    // Released at the end of the viewer: the stage sits wholly above the chart, not over it.
    const [stage, box] = await Promise.all([
      page.getByTestId('sim-stage').boundingBox(),
      chart.boundingBox(),
    ]);
    expect((stage?.y ?? 0) + (stage?.height ?? 0)).toBeLessThanOrEqual(box?.y ?? 0);
    expect(await uncovered(chart.locator('h3'))).toBe(true);
  });

  test('a slider reached by keyboard is not hidden under the stage', async ({ page }) => {
    await open(page, { width: 375, height: 812 });
    // From below the panel: the browser scrolls up to the slider.
    await page.getByTestId('gait-chart').evaluate((el) => el.scrollIntoView());
    const knee = page.getByRole('slider', { name: /Góc gập gối/ });
    await knee.focus();
    await expect(knee).toBeInViewport();
    expect(await uncovered(knee)).toBe(true);
  });
});

for (const [name, viewport] of [
  ['a phone held sideways', { width: 812, height: 375 }],
  ['desktop', { width: 1280, height: 800 }],
] as const) {
  test(`the stage is not pinned on ${name}`, async ({ page }) => {
    test.slow();
    await open(page, viewport);
    await expect(page.getByTestId('sim-stage')).not.toHaveCSS('position', 'sticky');
  });
}
