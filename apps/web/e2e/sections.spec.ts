import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// Folded sections, links that reach inside them, and the "Mục lục" dialog that is always in reach
// (#76, #198, #202).

interface SectionsFile {
  mechanism: { title: string };
  symptoms: { typical: string[]; seeExpert: string[]; redFlags: string[] };
}
const load = (slug: string) =>
  JSON.parse(
    readFileSync(join(process.cwd(), `../../content/injuries/${slug}/sections.json`), 'utf8'),
  ) as SectionsFile;
const sections = load('itbs');

const RED_FLAGS = 'Khi nào cần đi khám';

/** Every section that folds as a whole, by the id of its heading. */
const FOLDED = ['co-che', 'sources'];
const indexButton = (page: Page) => page.getByRole('button', { name: 'Mục lục' });
const indexDialog = (page: Page) => page.getByRole('dialog', { name: 'Trong bài này' });
const fold = (page: Page, id: string) => page.locator(`section[aria-labelledby="${id}"] > details`);

const open = async (page: Page, hash = '') => {
  await page.goto(`/itbs${hash}`);
  // The first load blocks the main thread; wait for the scene before clicking (lessons.md L1).
  await expect(page.getByTestId('sim-stage')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
};

test.describe('collapsed sections', () => {
  test.slow();

  test('start collapsed with only their heading, and open by click or Enter', async ({ page }) => {
    await open(page);
    for (const id of FOLDED) await expect(fold(page, id)).not.toHaveAttribute('open');
    const intro = page.locator('section[aria-labelledby="co-che"] p').first();
    await expect(intro).toBeHidden();

    await page.getByRole('heading', { level: 2, name: sections.mechanism.title }).click();
    await expect(fold(page, 'co-che')).toHaveAttribute('open');
    await expect(intro).toBeVisible();

    await fold(page, 'sources').locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(fold(page, 'sources')).toHaveAttribute('open');
  });

  test('a source link opens the sources and scrolls to the source', async ({ page }) => {
    await open(page);
    await page.getByRole('heading', { level: 2, name: sections.mechanism.title }).click();
    const ref = page.locator('section[aria-labelledby="co-che"] sup a').first();
    const target = await ref.getAttribute('href');
    expect(target).toMatch(/^#r\d+$/);
    await ref.click();
    await expect(fold(page, 'sources')).toHaveAttribute('open');
    await expect(page.locator(`ol.sources li${target}`)).toBeInViewport();
  });

  test('a URL with a #hash inside a collapsed section opens it', async ({ page }) => {
    await open(page, '#r1');
    await expect(fold(page, 'sources')).toHaveAttribute('open');
    await expect(page.locator('ol.sources li#r1')).toBeInViewport();
  });

  test('a source number in the text opens the sources on a phone too', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page);
    const ref = page.getByRole('region', { name: RED_FLAGS }).locator('sup a').first();
    const target = await ref.getAttribute('href');
    await ref.click();
    await expect(page.locator(`ol.sources li${target}`)).toBeInViewport();
  });
});

test.describe('the index dialog (#198)', () => {
  test.slow();

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 812 },
  ]) {
    test(`its button is in view at the top and at the end of the page, at ${viewport.width} px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      await expect(indexButton(page)).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(indexButton(page)).toBeInViewport({ ratio: 1 });
      // Not under anything: a click lands on it.
      await indexButton(page).click();
      await expect(indexDialog(page)).toBeVisible();
    });
  }

  const WAYS: readonly [string, (page: Page) => Promise<void>][] = [
    ['its button', (page) => indexDialog(page).getByRole('button', { name: 'Đóng' }).click()],
    ['Esc', (page) => page.keyboard.press('Escape')],
    ['a click outside', (page) => page.mouse.click(4, 4)],
  ];
  for (const [way, close] of WAYS) {
    test(`${way} closes it, and focus goes back to the button`, async ({ page }) => {
      await open(page);
      await indexButton(page).click();
      await expect(indexDialog(page)).toBeVisible();
      await close(page);
      await expect(indexDialog(page)).toBeHidden();
      await expect(indexButton(page)).toBeFocused();
    });
  }

  test('a click inside it, beside the links, keeps it open', async ({ page }) => {
    await open(page);
    await indexButton(page).click();
    await indexDialog(page).getByRole('heading', { name: 'Trong bài này' }).click();
    await expect(indexDialog(page)).toBeVisible();
  });

  test('by keyboard: a folded section opens, comes into view and has focus', async ({ page }) => {
    await open(page);
    await indexButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(indexDialog(page)).toBeVisible();
    const link = indexDialog(page).getByRole('link', { name: 'Cơ chế' });
    for (let i = 0; i < 12; i++) {
      if (await link.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(indexDialog(page)).toBeHidden();
    await expect(fold(page, 'co-che')).toHaveAttribute('open');
    await expect(fold(page, 'co-che').locator('summary')).toBeFocused();
    await expect(page.locator('#co-che')).toBeInViewport();
  });

  test('every entry has a target on the page, and choosing it shows and focuses it (#95)', async ({
    page,
  }) => {
    // Six actions for each of the ten sections, at about 1.5 s each on CI (lessons.md L2).
    test.setTimeout(180_000);
    await open(page);
    const links = page.locator('dialog nav a');
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href).toMatch(/^#[\w-]+$/);
      const target = page.locator(href);
      await expect(target, href).toHaveCount(1);
      await indexButton(page).click();
      await indexDialog(page).locator(`a[href="${href}"]`).click();
      await expect(indexDialog(page)).toBeHidden();
      await expect(target, href).toBeInViewport();
      const focused = await page.evaluate((id) => {
        const el = document.getElementById(id);
        return el !== null && (document.activeElement ?? null) === (el.closest('summary') ?? el);
      }, href.slice(1));
      expect(focused, href).toBe(true);
    }
  });
});

test.describe('the index hangs from its button (#234)', () => {
  test.slow();

  /**
   * Presses the button where it is. `locator.click()` first scrolls it to the middle of the screen,
   * because it sits inside scroll-padding-top, and so moves the page a reader would not move.
   */
  const press = async (page: Page) => {
    const box = await indexButton(page).boundingBox();
    if (!box) throw new Error('no button');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const boxes = async (page: Page) => {
    const [button, list] = await Promise.all([
      indexButton(page).boundingBox(),
      indexDialog(page).boundingBox(),
    ]);
    if (!button || !list) throw new Error('the index is not open');
    return { button, list };
  };
  /** Waits until it has slid into place, then checks where it hangs. */
  const expectUnderButton = async (page: Page) => {
    await expect(async () => {
      const { button, list } = await boxes(page);
      expect(list.y - (button.y + button.height)).toBeCloseTo(8, 0);
      expect(list.x + list.width).toBeCloseTo(button.x + button.width, 0);
    }).toPass({ timeout: 5_000 });
  };

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 812 },
    // Too short for the whole list.
    { width: 667, height: 375 },
  ]) {
    test(`at the top and after scrolling, at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      for (const y of [0, 1500]) {
        await page.evaluate((to) => window.scrollTo(0, to), y);
        await press(page);
        await expectUnderButton(page);
        const { list } = await boxes(page);
        expect(list.x).toBeGreaterThanOrEqual(0);
        expect(list.y + list.height).toBeLessThanOrEqual(viewport.height);
        // The last entry can be reached inside the list, and the page is not dimmed.
        const last = indexDialog(page).getByRole('link').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 1 });
        expect(
          await indexDialog(page).evaluate(
            (el) => getComputedStyle(el, '::backdrop').backgroundColor,
          ),
        ).toBe('rgba(0, 0, 0, 0)');
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        ).toBeLessThanOrEqual(0);
        await page.keyboard.press('Escape');
        await expect(indexDialog(page)).toBeHidden();
      }
    });
  }

  test('it stays under the button when the page scrolls behind it', async ({ page }) => {
    await open(page);
    await press(page);
    await page.evaluate(() => window.scrollTo(0, 900));
    await expectUnderButton(page);
  });

  test('opening and closing it does not move the page', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.scrollTo(0, 1200));
    const y = () => page.evaluate(() => window.scrollY);
    await press(page);
    await expectUnderButton(page);
    expect(await y()).toBe(1200);
    await page.keyboard.press('Escape');
    await expect(indexDialog(page)).toBeHidden();
    expect(await y()).toBe(1200);
  });

  test('it marks the section being read, and only that one', async ({ page }) => {
    await open(page);
    const current = indexDialog(page).locator('[aria-current="location"]');
    await press(page);
    await expect(current).toHaveText('Mô phỏng 3D');
    // Side by side on a wide screen: the chosen one is marked, not its neighbour.
    for (const name of [RED_FLAGS, 'Triệu chứng', 'Phục hồi', 'Nguồn tham khảo']) {
      await indexDialog(page).getByRole('link', { name, exact: true }).click();
      await expect(indexDialog(page)).toBeHidden();
      await page.waitForFunction(
        () => {
          const w = window as unknown as { lastY?: number };
          const still = w.lastY === window.scrollY;
          w.lastY = window.scrollY;
          return still;
        },
        undefined,
        { polling: 150 },
      );
      await press(page);
      await expect(current).toHaveText(name);
      // More than a colour.
      await expect(current.locator('svg')).toBeVisible();
    }
    await expect(indexDialog(page).locator('svg')).toHaveCount(1);
  });

  test('"Khi nào cần đi khám" is red, the others are not', async ({ page }) => {
    await open(page);
    await press(page);
    const colours = await indexDialog(page)
      .getByRole('link')
      .evaluateAll((as) => as.map((a) => [a.textContent, getComputedStyle(a).color]));
    const danger = 'rgb(193, 0, 7)';
    expect(colours.filter(([, colour]) => colour === danger)).toEqual([[RED_FLAGS, danger]]);
  });

  /** Chooses an entry and returns every place the page stops at on the way. */
  const stops = async (page: Page, id: string) => {
    await press(page);
    return page.evaluate(async (to) => {
      const seen = [window.scrollY];
      document.querySelector<HTMLElement>(`dialog nav a[href="#${to}"]`)?.click();
      const start = performance.now();
      while (performance.now() - start < 1_500) {
        await new Promise(requestAnimationFrame);
        if (window.scrollY !== seen.at(-1)) seen.push(window.scrollY);
      }
      return seen;
    }, id);
  };

  test('a near section is reached by a smooth scroll, a far one at once', async ({ page }) => {
    // A short page: without a 3D scene the frames come often enough to see the scroll, on CI too.
    await page.setViewportSize({ width: 1280, height: 560 });
    await page.goto('/plantar-heel-pain', { waitUntil: 'networkidle' });
    const offset = (id: string) =>
      page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top / window.innerHeight);
    expect(await offset('red-flags')).toBeLessThan(2);
    expect(await offset('sources')).toBeGreaterThan(2);
    // A jump has two stops, the start and the end.
    expect((await stops(page, 'red-flags')).length).toBeGreaterThan(2);
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await stops(page, 'sources')).toHaveLength(2);
    // The smooth scroll was for that choice only.
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    ).toBe('auto');
  });

  test('with reduced motion it opens in place and every section is reached at once', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    await press(page);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.keyboard.press('Escape');
    expect(await stops(page, 'red-flags')).toHaveLength(2);
  });

  test('it fades and slides in with the shared duration', async ({ page }) => {
    await open(page);
    const moving = await indexButton(page).evaluate((el: HTMLElement) => {
      el.click();
      return document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition && a.effect instanceof KeyframeEffect)
        .filter((a) => (a.effect as KeyframeEffect).target instanceof HTMLDialogElement)
        .map((a) => [(a as CSSTransition).transitionProperty, a.effect?.getTiming().duration]);
    });
    expect(moving).toEqual(
      expect.arrayContaining([
        ['opacity', 200],
        ['translate', 200],
      ]),
    );
  });

  test('a short page has the same list', async ({ page }) => {
    await page.goto('/achilles');
    await press(page);
    await expectUnderButton(page);
    await indexDialog(page).getByRole('link', { name: RED_FLAGS }).click();
    await expect(page.locator('#red-flags')).toBeInViewport();
    await expect(page.locator('#red-flags')).toBeFocused();
  });
});

test.describe('page order (#167)', () => {
  // docs/design/guide.md, "Thứ tự trang chấn thương".
  const ORDER = [
    'sim',
    'trieu-chung',
    'red-flags',
    'de-nham',
    'nguyen-nhan',
    'co-che',
    'rehab',
    'myths',
    'sources',
  ];

  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: sections and the index follow the reading order`, async ({ page }) => {
      await page.goto(`/${slug}`);
      const headings = await page
        .locator('main :is(section, h2)[id]:not(dialog *)')
        .evaluateAll((hs) => hs.map((h) => h.id));
      expect(headings).toEqual(ORDER);
      const menu = await page
        .locator('dialog nav a')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(menu).toEqual(ORDER.map((id) => `#${id}`));
    });
  }
});

test.describe('what it is confused with (#196)', () => {
  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: an open table of its own; at 375 px each row is a block`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/${slug}`);
      const region = page.getByRole('region', { name: 'Dễ nhầm với' });
      const [name, difference] = [region.locator('tbody th').first(), region.locator('td').first()];
      const place = async () => {
        const [a, b] = await Promise.all([name.boundingBox(), difference.boundingBox()]);
        if (!a || !b) throw new Error('the row is not visible');
        return { a, b };
      };
      const wide = await place();
      expect(wide.b.x).toBeGreaterThan(wide.a.x + wide.a.width - 1);
      await page.setViewportSize({ width: 375, height: 812 });
      const narrow = await place();
      expect(narrow.b.x).toBe(narrow.a.x);
      expect(narrow.b.y).toBeGreaterThanOrEqual(narrow.a.y + narrow.a.height);
    });
  }
});

/** Both open sections of a page: no click needed, not foldable, complete, in the right order. */
async function expectSymptomsAndCare(page: Page, slug: string) {
  const { symptoms } = load(slug);
  const typical = page.getByRole('region', { name: 'Triệu chứng', exact: true });
  const care = page.getByRole('region', { name: RED_FLAGS });
  for (const region of [typical, care]) {
    await expect(region).toBeVisible();
    await expect(region.locator('details, summary')).toHaveCount(0);
    await expect(region.locator('xpath=ancestor::details')).toHaveCount(0);
  }
  await expect(typical.getByRole('listitem')).toHaveCount(symptoms.typical.length);
  await expect(care.getByRole('heading', { level: 3 })).toHaveText([
    'Nên đi khám nếu',
    'Đi khám ngay nếu',
  ]);
  const lists = care.getByRole('list');
  await expect(lists.nth(0).getByRole('listitem')).toHaveCount(symptoms.seeExpert.length);
  await expect(lists.nth(1).getByRole('listitem')).toHaveCount(symptoms.redFlags.length);
  await expect(care.getByRole('listitem').last()).toBeVisible();

  // Right after the simulation and its chart: nothing else sits between.
  const between = await page.evaluate(() => {
    const row = document.getElementById('trieu-chung')?.closest('section')?.parentElement;
    return row?.previousElementSibling?.id;
  });
  expect(between).toBe('sim');
}

test.describe('symptoms and when to see a doctor (#106, #167, #197)', () => {
  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: both are open, right after the simulation`, async ({ page }) => {
      await page.goto(`/${slug}`);
      await expectSymptomsAndCare(page, slug);
    });

    test(`${slug}: side by side at 1280 px, stacked at 375 px`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/${slug}`);
      const place = async () => {
        const [a, b] = await Promise.all(
          ['Triệu chứng', RED_FLAGS].map((name) =>
            page.getByRole('region', { name, exact: true }).boundingBox(),
          ),
        );
        if (!a || !b) throw new Error('a section is not visible');
        return { a, b };
      };
      const wide = await place();
      expect(wide.b.y).toBe(wide.a.y);
      expect(wide.b.x).toBeGreaterThan(wide.a.x + wide.a.width);
      await page.setViewportSize({ width: 375, height: 812 });
      const narrow = await place();
      expect(narrow.b.x).toBe(narrow.a.x);
      expect(narrow.b.y).toBeGreaterThan(narrow.a.y + narrow.a.height);
    });
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`only the heading and its icon are red, on the plain card (${theme})`, async ({
      page,
    }) => {
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto('/itbs');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const colours = await page.evaluate(() => {
        const danger = document.createElement('i');
        danger.style.color = 'var(--danger)';
        document.body.append(danger);
        const red = getComputedStyle(danger).color;
        const care = document.getElementById('red-flags')?.closest('section');
        const typical = document.getElementById('trieu-chung')?.closest('section');
        if (!care || !typical) throw new Error('section missing');
        const isRed = (el: Element) => {
          const s = getComputedStyle(el);
          return s.color === red || s.backgroundColor === red || s.borderTopColor === red;
        };
        return {
          background: getComputedStyle(care).backgroundColor,
          beside: getComputedStyle(typical).backgroundColor,
          heading: isRed(care.querySelector('h2') as Element),
          other: [care, ...care.querySelectorAll('*')]
            .filter((el) => !el.closest('h2') && isRed(el))
            .map((el) => el.tagName),
        };
      });
      expect(colours.background).toBe(colours.beside);
      expect(colours.heading).toBe(true);
      expect(colours.other).toEqual([]);
    });
  }

  test('a URL with #red-flags lands on it', async ({ page }) => {
    test.slow();
    await open(page, '#red-flags');
    await expect(page.locator('#red-flags')).toBeInViewport();
  });
});

/** The phases as the guide has them: numbered, the first open, each with its three parts. */
async function expectPhases(page: Page) {
  const phases = page.getByRole('region', { name: 'Phục hồi' }).locator('details');
  const n = await phases.count();
  expect(n).toBeGreaterThan(1);
  for (let i = 0; i < n; i++) {
    const phase = phases.nth(i);
    const gate = phase.getByText('Tiêu chí để đi tiếp:');
    if (i === 0) await expect(phase).toHaveAttribute('open');
    else {
      await expect(phase).not.toHaveAttribute('open');
      await expect(gate).toBeHidden();
      await phase.locator('summary b').click();
    }
    await expect(phase.getByRole('heading', { name: 'Nên làm' })).toBeVisible();
    await expect(phase.getByRole('heading', { name: 'Tránh' })).toBeVisible();
    await expect(gate).toBeVisible();
  }
  // Opening one never closes another.
  await expect(phases.first()).toHaveAttribute('open');
}

test.describe('causes, rehab, myths and sources (#202)', () => {
  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: the first rehab phase is open, the others fold`, async ({ page }) => {
      await page.goto(`/${slug}`);
      await expectPhases(page);
    });

    test(`${slug}: the causes are open; each myth folds on its own`, async ({ page }) => {
      // The game links to this id (GAME-4).
      await page.goto(`/${slug}#nguyen-nhan`);
      const causes = page.getByRole('region', { name: 'Vì sao runner bị' });
      await expect(causes.getByRole('listitem').first()).toBeVisible();
      await expect(causes.locator('details')).toHaveCount(0);
      const myths = page.getByRole('region', { name: 'Hiểu lầm phổ biến' }).locator('details');
      await expect(myths.first().locator('p')).toBeHidden();
      await myths.first().locator('summary').click();
      await expect(myths.first().locator('p')).toBeVisible();
      await expect(myths.nth(1)).not.toHaveAttribute('open');
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: every section can be opened and read`, async ({ page }) => {
      await page.goto(`/${slug}`);
      await expectPhases(page);
      const myth = page
        .getByRole('region', { name: 'Hiểu lầm phổ biến' })
        .locator('details')
        .first();
      await myth.locator('summary').click();
      await expect(myth.locator('p')).toBeVisible();
      for (const id of FOLDED) {
        await fold(page, id).locator('summary').click();
        await expect(fold(page, id).locator('p, li').first()).toBeVisible();
      }
    });
  }

  for (const slug of ['itbs', 'pfps']) {
    test(`${slug}: the symptoms and when to see a doctor are open`, async ({ page }) => {
      await page.goto(`/${slug}`);
      await expectSymptomsAndCare(page, slug);
    });
  }
});
