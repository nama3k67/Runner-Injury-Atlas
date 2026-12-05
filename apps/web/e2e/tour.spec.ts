import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

interface TourFile {
  steps: {
    title: string;
    enter: { camera?: string; kneeAngle?: number };
    lines: { text: string }[];
  }[];
}
// Expected scene state comes from the content, so the test follows tour edits.
const { steps } = JSON.parse(
  readFileSync(join(process.cwd(), '../../content/injuries/itbs/tour.json'), 'utf8'),
) as TourFile;
const VIEW_LABEL: Record<string, string> = {
  lateral: 'Mặt ngoài',
  front: 'Phía trước',
  knee: 'Cận gối',
  hip: 'Hông',
};

/** Camera and knee angle once step `n` (0-based) has been entered, before its line actions. */
const sceneAt = (n: number) => {
  let camera = 'lateral';
  let knee = 0;
  for (const s of steps.slice(0, n + 1)) {
    camera = s.enter.camera ?? camera;
    knee = s.enter.kneeAngle ?? knee;
  }
  return { camera, knee };
};

const step = (n: number) => {
  const s = steps[n];
  if (!s) throw new Error(`tour.json has no step ${n}`);
  return s;
};

const expectStep = async (page: Page, n: number) => {
  await expect(page.getByTestId('tour-title')).toHaveText(
    `${n + 1}/${steps.length} · ${step(n).title}`,
  );
  const { camera, knee } = sceneAt(n);
  await expect(
    page
      .getByRole('group', { name: 'Góc nhìn' })
      .getByRole('button', { name: VIEW_LABEL[camera], exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sim-knee')).toHaveText(`${knee}°`);
};

const openStage = async (page: Page) => {
  await page.goto('/itbs');
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};

/** The voice menu sits behind the settings button next to the tour button (#93). */
const openVoiceMenu = (page: Page) =>
  page.getByRole('button', { name: 'Cài đặt thuyết minh' }).click();

const startButton = (page: Page) => page.getByRole('button', { name: /^▶ Nghe thuyết minh/ });

// A Vietnamese voice that never finishes a line, so the tour only moves when told to.
const stubVietnameseVoice = (page: Page) =>
  page.addInitScript(() => {
    const spoken: { text: string; lang: string }[] = [];
    Object.assign(window, { __spoken: spoken });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        lang = '';
        voice: unknown = null;
        onend: unknown = null;
        onerror: unknown = null;
        constructor(public text: string) {}
      },
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [
          { lang: 'en-US', name: 'English' },
          { lang: 'vi-VN', name: 'Test Tiếng Việt' },
        ],
        speak: (u: { text: string; lang: string }) => spoken.push({ text: u.text, lang: u.lang }),
        cancel: () => {},
      },
    });
  });

test.describe('guided tour', () => {
  // Each action takes about 2 s on CI's mobile software GL, fills about 5 s (lessons.md L2). Keep
  // every test well under 40 actions: one test doing all of this ran out of the 90 s budget.
  test.slow();
  // These tests read with the browser's voice: no recorded narration, even if a checkout has some.
  test.beforeEach(({ page }) => page.route('**/narration/**', (r) => r.fulfill({ status: 404 })));

  test('reads with a Vietnamese voice and steps with the keyboard', async ({ page }) => {
    await stubVietnameseVoice(page);
    await openStage(page);
    const knee = page.getByLabel('Góc gập gối');
    await knee.fill('30');

    await startButton(page).click();
    const tour = page.getByRole('region', { name: 'Thuyết minh' });
    await expect(tour).toBeVisible();
    await expectStep(page, 0);
    await expect(page.getByTestId('tour-caption')).toHaveText(step(0).lines[0]?.text ?? '');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken))
      .toContainEqual({ text: step(0).lines[0]?.text, lang: 'vi-VN' });

    // Next and previous with the keyboard.
    await tour.getByRole('button', { name: 'Đoạn sau' }).focus();
    await page.keyboard.press('Enter');
    await expectStep(page, 1);
    await page.keyboard.press('Enter');
    await expectStep(page, 2);
    // "Previous" goes back a step only from a step's first line; later it restarts the step (v0.3).
    // The app's safety timer moves a line on after ~11 s even if the voice never ends, and CI spends
    // ~1.5 s per action, so press it straight after entering a step, with no checks in between.
    await page.keyboard.press('Enter');
    await tour.getByRole('button', { name: 'Đoạn trước' }).focus();
    await page.keyboard.press('Enter');
    await expectStep(page, 2);
  });

  test('a step dot jumps to that step by mouse or keyboard, and the dots fit a 375 px screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await stubVietnameseVoice(page);
    await openStage(page);
    await startButton(page).click();
    const tour = page.getByRole('region', { name: 'Thuyết minh' });
    const dot = (n: number) =>
      tour.getByRole('button', { name: `Bước ${n + 1}: ${step(n).title}`, exact: true });
    const last = steps.length - 1;

    await dot(last).click();
    await expectStep(page, last);
    await expect(dot(last)).toHaveAttribute('aria-current', 'step');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken))
      .toContainEqual({ text: step(last).lines[0]?.text, lang: 'vi-VN' });

    await dot(3).focus();
    await page.keyboard.press('Enter');
    await expectStep(page, 3);

    // WCAG 2.2 target size (minimum), and no sideways overflow on a small phone.
    const sizes = await tour
      .getByRole('button', { name: /^Bước \d+:/ })
      .evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect()).map((r) => [r.width, r.height]),
      );
    expect(sizes).toHaveLength(steps.length);
    expect(sizes.every(([w = 0, h = 0]) => w >= 24 && h >= 24)).toBe(true);
    expect(
      await tour.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= 375,
      ),
    ).toBe(true);
  });

  test('a slider the reader moves pauses the tour, and stopping leaves the scene usable', async ({
    page,
  }) => {
    await stubVietnameseVoice(page);
    await openStage(page);
    const knee = page.getByLabel('Góc gập gối');
    await startButton(page).click();
    const tour = page.getByRole('region', { name: 'Thuyết minh' });
    await expect(tour).toBeVisible();

    await knee.fill('40');
    await expect(page.getByTestId('tour-caption')).toContainText('tạm dừng');
    await expect(tour.getByRole('button', { name: 'Tiếp tục' })).toBeVisible();

    // Stop with the keyboard; the scene stays usable.
    await tour.getByRole('button', { name: 'Thoát thuyết minh' }).focus();
    await page.keyboard.press('Enter');
    await expect(tour).toHaveCount(0);
    await expect(startButton(page)).toHaveText(/Nghe thuyết minh/);
    await knee.fill('25');
    await expect(page.getByTestId('sim-zone')).toHaveText('TRONG VÙNG ÉP');
  });

  test('the side panel button pauses and resumes, and leaving the page pauses with a note', async ({
    page,
  }) => {
    await stubVietnameseVoice(page);
    await openStage(page);
    await startButton(page).click();
    const tour = page.getByRole('region', { name: 'Thuyết minh' });
    const caption = page.getByTestId('tour-caption');
    const firstLine = step(0).lines[0]?.text ?? '';
    await expect(caption).toHaveText(firstLine);

    // The big button pauses and resumes; only the tour bar's ✕ leaves the tour.
    await page.getByRole('button', { name: '⏸ Tạm dừng thuyết minh' }).click();
    await expect(tour.getByRole('button', { name: 'Tiếp tục' })).toBeVisible();
    await page.getByRole('button', { name: '▶ Nghe tiếp' }).click();
    await expect(tour.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();

    // Hiding the page pauses the tour and the caption says how to go on.
    const setHidden = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await setHidden(true);
    await setHidden(false);
    await expect(caption).toContainText('rời trang');
    await expect(page.getByRole('button', { name: '▶ Nghe tiếp' })).toBeVisible();
    await tour.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(caption).toHaveText(firstLine);
  });

  test('without speech synthesis the captions still show and the reader can advance', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', { value: undefined });
    });
    await openStage(page);
    await startButton(page).click();
    await expect(page.getByTestId('tour-caption')).toHaveText(step(0).lines[0]?.text ?? '');
    await expect(page.getByText('chưa có giọng đọc tiếng Việt')).toBeVisible();
    await page
      .getByRole('region', { name: 'Thuyết minh' })
      .getByRole('button', { name: 'Đoạn sau' })
      .click();
    await expectStep(page, 1);
  });
});

// Two recorded voices for the first two lines of step 1. The files themselves are routed per test.
const recorded = (id: string, label: string) => [
  id,
  {
    label,
    gender: 'nu',
    region: 'bac',
    lines: Object.fromEntries(
      ['s1-l1', 's1-l2'].map((l) => [l, { textSha256: 'a'.repeat(64), settings: {} }]),
    ),
  },
];
const routeManifest = (page: Page) =>
  page.route('**/narration/itbs/manifest.json', (r) =>
    r.fulfill({
      json: {
        voices: Object.fromEntries([
          recorded('ngoc-huyen', 'Ngọc Huyền'),
          recorded('truc-ly', 'Trúc Ly'),
        ]),
      },
    }),
  );

test.describe('recorded narration (ADR 0014)', () => {
  test.slow();

  test('the reader picks a voice, only its files load, and the choice is remembered', async ({
    page,
  }) => {
    await stubVietnameseVoice(page);
    // A player that starts and never ends, so the line stays on its recording.
    await page.addInitScript(() => {
      const played: string[] = [];
      Object.assign(window, { __played: played });
      HTMLMediaElement.prototype.play = function () {
        played.push(new URL(this.src).pathname);
        return Promise.resolve();
      };
    });
    await routeManifest(page);
    const audio: string[] = [];
    await page.route('**/narration/itbs/*/*.ogg', (r) => {
      audio.push(new URL(r.request().url()).pathname);
      return r.fulfill({ status: 200, contentType: 'audio/ogg', body: '' });
    });
    await openStage(page);
    await openVoiceMenu(page);

    const menu = page.getByLabel('Giọng đọc');
    await expect(menu).toHaveValue('ngoc-huyen');
    await expect(menu.locator('option').last()).toHaveText('Giọng của trình duyệt');
    await expect(page.getByText('được tạo bằng AI với')).toBeVisible();
    await menu.selectOption('truc-ly');

    await startButton(page).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __played: string[] }).__played))
      .toContain('/narration/itbs/truc-ly/s1-l1.ogg');
    expect(audio.length).toBeGreaterThan(0);
    expect(audio.every((u) => u.startsWith('/narration/itbs/truc-ly/'))).toBe(true);

    await page.reload();
    await expect(page.getByLabel('Giọng đọc')).toHaveValue('truc-ly');
    expect(await page.evaluate(() => localStorage.getItem('atlas.narrationVoice'))).toBe('truc-ly');
  });

  test("a file that fails to load is read by the browser's voice, and the tour goes on", async ({
    page,
  }) => {
    await stubVietnameseVoice(page);
    await routeManifest(page);
    await page.route('**/narration/itbs/*/*.ogg', (r) => r.fulfill({ status: 404 }));
    await openStage(page);
    await expect(page.getByLabel('Giọng đọc')).toHaveValue('ngoc-huyen');

    await startButton(page).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken))
      .toContainEqual({ text: step(0).lines[0]?.text, lang: 'vi-VN' });
    await expectStep(page, 0);
    await page
      .getByRole('region', { name: 'Thuyết minh' })
      .getByRole('button', { name: 'Đoạn sau' })
      .click();
    await expectStep(page, 1);
  });
});
