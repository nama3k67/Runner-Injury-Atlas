import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent, readContentFiles, readNarration } from './load';
import { ContentParseError, parseContent, stableStringify } from './parse';
import {
  type Content,
  MODEL_PARTS,
  type NarrationManifest,
  narrationManifestSchema,
} from './schemas';
import {
  injuryCitations,
  sourceRefs,
  textSha256,
  validateContent,
  validateNarration,
} from './validate';

const ROOT = resolve(__dirname, '../../../content');
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const itbsOf = (c: Content) => c.injuries.find((b) => b.injury.slug === 'itbs');

describe('repository content', () => {
  it('parses and passes every cross-file rule', () => {
    const report = validateContent(loadContent(ROOT));
    expect(report.errors).toEqual([]);
  });

  it('cites every source somewhere, except sources whose notes come before their page', () => {
    // ADR 0017: a new injury's sources and evidence notes land first, so the maintainer can
    // check the notes before the page cites them. Such a source has a note; any other uncited
    // source is a mistake.
    const content = loadContent(ROOT);
    const noted = new Set(content.evidence.map((n) => n.source));
    const uncited = validateContent(content)
      .warnings.filter((w) => w.message.endsWith('is never cited'))
      .map((w) => w.message.split(' ')[0] ?? '');
    expect(uncited.filter((id) => !noted.has(id))).toEqual([]);
  });

  it('has a stable content hash that ignores workflow fields', () => {
    const files = readContentFiles(ROOT);
    const before = itbsOf(parseContent(files))?.contentHash;
    const edited = clone(files) as Record<string, Record<string, unknown>>;
    const injury = edited['injuries/itbs/injury.json'];
    if (!injury) throw new Error('fixture missing');
    injury.updatedAt = '2030-01-01';
    expect(itbsOf(parseContent(edited))?.contentHash).toBe(before);
    injury.summary = `${String(injury.summary)} Thêm một câu.`;
    expect(itbsOf(parseContent(edited))?.contentHash).not.toBe(before);
  });
});

describe('medical content gate', () => {
  it('rejects a citation of a source that does not exist', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, Record<string, unknown>>;
    const term = files['terms/itb.json'];
    if (!term) throw new Error('fixture missing');
    term.body = `${String(term.body)} Một nhận định mới[^r999].`;
    const { errors } = validateContent(parseContent(files));
    expect(errors.some((e) => e.message.includes('[^r999]'))).toBe(true);
  });

  it('refuses a professional review stamp on any page (ADR 0019)', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, Record<string, unknown>>;
    const injury = files['injuries/itbs/injury.json'];
    if (!injury) throw new Error('fixture missing');
    injury.review = {
      reviewerName: 'Nguyễn Văn A',
      reviewerTitle: 'Chuyên viên vật lý trị liệu',
      reviewedAt: '2026-12-01',
      contentHash: 'a'.repeat(64),
    };
    const { errors } = validateContent(parseContent(files));
    expect(errors.some((e) => e.message.includes('"review" must stay null'))).toBe(true);
  });

  it('requires every myth "fact" to cite a source', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const myths = files['injuries/itbs/myths.json'] as { fact: string }[];
    if (!myths[0]) throw new Error('fixture missing');
    myths[0].fact = 'Một khẳng định dài nhưng không có nguồn nào cả.';
    const { errors } = validateContent(parseContent(files));
    expect(errors.some((e) => e.message.includes('must cite a source'))).toBe(true);
  });

  it('requires every claim in the long-form sections to cite a source', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const sections = files['injuries/itbs/sections.json'] as {
      symptoms: { typical: string[]; differential: { difference: string }[] };
    };
    sections.symptoms.typical[0] = 'Một dấu hiệu dài nhưng không có nguồn nào cả.';
    const row = sections.symptoms.differential[0];
    if (!row) throw new Error('fixture missing');
    row.difference = 'Một điểm khác dài nhưng không có nguồn nào cả.';
    const { errors } = validateContent(parseContent(files));
    const messages = errors.map((e) => e.message);
    expect(messages).toContain('symptoms.typical.0: must cite a source');
    expect(messages).toContain('symptoms.differential.0.difference: must cite a source');
  });

  it('checks that a clinical test points at a known term', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const sections = files['injuries/itbs/sections.json'] as {
      tests: { items: { scene?: { term: string } }[] };
    };
    const withScene = sections.tests.items.find((t) => t.scene);
    if (!withScene?.scene) throw new Error('fixture missing');
    withScene.scene.term = 'no-such-term';
    const { errors } = validateContent(parseContent(files));
    expect(errors.some((e) => e.message.includes('unknown term "no-such-term"'))).toBe(true);
  });

  it('requires every run mode explanation to cite a source', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const sim = files['injuries/itbs/simulation.json'] as {
      gait: Record<string, { explanation: string }>;
    };
    if (!sim.gait.down) throw new Error('fixture missing');
    sim.gait.down.explanation = 'Một giải thích dài nhưng không có nguồn nào cả.';
    const { errors } = validateContent(parseContent(files));
    expect(errors.some((e) => e.message === 'gait.down.explanation: must cite a source')).toBe(
      true,
    );
  });
});

describe('run modes per injury (#157)', () => {
  type Files = Record<string, Record<string, unknown>>;
  const withGait = (keep: string[]) => {
    const files = clone(readContentFiles(ROOT)) as Files;
    const sim = files['injuries/itbs/simulation.json'] as { gait: Record<string, unknown> };
    sim.gait = Object.fromEntries(Object.entries(sim.gait).filter(([m]) => keep.includes(m)));
    return files;
  };
  const errorsOf = (files: Files) =>
    validateContent(parseContent(files)).errors.map((e) => `${e.file}: ${e.message}`);
  type TourFile = {
    steps: { id: string; enter: { mode?: string }; lines: { id: string; actions?: unknown[] }[] }[];
  };
  const tourOf = (files: Files) => files['injuries/itbs/tour.json'] as unknown as TourFile;
  const stripTourModes = (files: Files) => {
    for (const step of tourOf(files).steps) {
      if (step.enter.mode !== 'manual') delete step.enter.mode;
      for (const line of step.lines) delete line.actions;
    }
    return files;
  };

  it('accepts an injury with only some of the modes', () => {
    expect(errorsOf(stripTourModes(withGait(['down'])))).toEqual([]);
  });

  it('rejects an injury with no mode', () => {
    expect(() => parseContent(withGait([]))).toThrow(/simulation\.json: gait/);
  });

  it('rejects a tour step or a line that plays a mode the injury does not have', () => {
    const files = stripTourModes(withGait(['flat', 'down']));
    const [step] = tourOf(files).steps;
    const line = step?.lines[0];
    if (!step || !line) throw new Error('fixture missing');
    step.enter.mode = 'fast';
    line.actions = [{ type: 'mode', mode: 'fast', afterMs: 1000 }];
    expect(errorsOf(files)).toEqual([
      `injuries/itbs/tour.json: ${step.id}.enter.mode: "fast" is not a run mode of this injury`,
      `injuries/itbs/tour.json: ${line.id}.actions: "fast" is not a run mode of this injury`,
    ]);
  });
});

describe('simulation insight bands', () => {
  type Insight = {
    bands: { minDeg: number; maxDeg: number; text: string }[];
    hipDrop: { minDeg: number; text: string };
  };
  const errorsAfter = (edit: (insight: Insight) => void) => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const sim = files['injuries/itbs/simulation.json'] as { insight?: Insight };
    if (!sim.insight?.bands[1]) throw new Error('fixture missing');
    edit(sim.insight);
    return validateContent(parseContent(files)).errors.map((e) => e.message);
  };
  const band = (insight: Insight, i: number) => {
    const b = insight.bands[i];
    if (!b) throw new Error('fixture missing');
    return b;
  };

  it('accepts the bands in the repository', () => {
    expect(errorsAfter(() => {})).toEqual([]);
  });
  it('rejects a gap between bands', () => {
    expect(errorsAfter((s) => (band(s, 1).minDeg += 1))).toContainEqual(
      expect.stringMatching(/^insight\.bands: gap/),
    );
  });
  it('rejects a gap at either end of 0–90°', () => {
    expect(errorsAfter((s) => (band(s, 0).minDeg = 1))).toContain('insight.bands: gap 0–0°');
    expect(errorsAfter((s) => (band(s, s.bands.length - 1).maxDeg = 89))).toContain(
      'insight.bands: gap 90–90°',
    );
  });
  it('rejects overlapping bands', () => {
    expect(errorsAfter((s) => (band(s, 1).minDeg -= 1))).toContain(
      'insight.bands.1: overlaps the band before',
    );
  });
  it('rejects a band text citing an unknown source', () => {
    expect(errorsAfter((s) => (band(s, 0).text += '[^r999]'))).toContainEqual(
      expect.stringContaining('[^r999]'),
    );
  });
  it('requires the hip-drop addendum to cite a source', () => {
    expect(
      errorsAfter((s) => (s.hipDrop.text = 'Một nhận định dài không có nguồn nào cả.')),
    ).toContain('insight.hipDrop.text: must cite a source');
  });
  it('rejects a hip-drop threshold the slider cannot reach', () => {
    expect(errorsAfter((s) => (s.hipDrop.minDeg = 99))).toContain(
      'insight.hipDrop.minDeg: above the hip slider maximum',
    );
  });
});

describe('evidence notes', () => {
  const note = (source: string) => ({
    source,
    studyType: 'Nghiên cứu giải phẫu trên tử thi',
    supports: ['Dải chậu chày bám vào lồi cầu ngoài xương đùi.'],
    doesNotSupport: ['Kết quả điều trị trên người chạy.'],
    limits: ['Mẫu nhỏ.'],
    checked: false,
  });

  it('warns about a source without a note, and not about one with a note', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    files['evidence/r1.json'] = note('r1');
    const { errors, warnings } = validateContent(parseContent(files));
    expect(errors).toEqual([]);
    const missing = warnings.filter((w) => w.message.includes('no evidence note'));
    expect(missing.some((w) => w.message.startsWith('r1 '))).toBe(false);
    expect(missing.some((w) => w.message.startsWith('r2 '))).toBe(true);
  });

  it('rejects a note for a source that does not exist', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    files['evidence/r999.json'] = note('r999');
    const { errors } = validateContent(parseContent(files));
    expect(errors).toContainEqual({
      file: 'evidence/r999.json',
      message: 'note for unknown source "r999"',
    });
  });

  it('requires the note to be named after its source', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    files['evidence/r2.json'] = note('r1');
    expect(() => parseContent(files)).toThrow(/must match the file name/);
  });

  describe('a published safety claim cites only checked sources (ADR 0019)', () => {
    const findings = (issues: { file: string; message: string }[], ref: string) =>
      issues.filter((i) => i.file === 'injuries/itbs' && i.message.startsWith(`cites ${ref} `));
    const publish = (files: Record<string, unknown>) => {
      const injury = files['injuries/itbs/injury.json'] as Record<string, unknown>;
      injury.status = 'published';
    };

    it('warns on a draft that cites a source with no note, naming where', () => {
      const { errors, warnings } = validateContent(loadContent(ROOT));
      expect(errors).toEqual([]);
      const r1 = findings(warnings, 'r1');
      expect(r1).toHaveLength(1);
      expect(r1[0]?.message).toMatch(/first at injury\.json summarySources\.0/);
    });

    it('still warns when the note exists but is not checked', () => {
      const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
      files['evidence/r1.json'] = note('r1');
      expect(findings(validateContent(parseContent(files)).warnings, 'r1')).toHaveLength(1);
    });

    it('says nothing about a source whose note is checked', () => {
      const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
      files['evidence/r1.json'] = { ...note('r1'), checked: true };
      const { errors, warnings } = validateContent(parseContent(files));
      expect(findings([...errors, ...warnings], 'r1')).toEqual([]);
    });

    // seeExpert and the red flags cite r16 and r17; rehab cites r3, r9 and r12.
    const SAFETY = ['r3', 'r9', 'r12', 'r16', 'r17'];

    it.each(['seeExpert', 'redFlags'] as const)(
      'every item of symptoms.%s must cite a source, and a checked one once published',
      (list) => {
        const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
        const { symptoms } = files['injuries/itbs/sections.json'] as {
          symptoms: Record<typeof list, string[]>;
        };
        const last = symptoms[list].push('Một dấu hiệu.') - 1;
        const file = 'injuries/itbs/sections.json';
        expect(validateContent(parseContent(files)).errors).toEqual([
          { file, message: `symptoms.${list}.${last}: must cite a source` },
        ]);

        // r1 is cited nowhere critical, so only this item can make it an error.
        symptoms[list][last] = 'Một dấu hiệu[^r1].';
        publish(files);
        const [r1] = findings(validateContent(parseContent(files)).errors, 'r1');
        expect(r1?.message).toContain(`first at sections.json symptoms.${list}.${last}`);
      },
    );

    it('fails when a red flag or a rehab step cites an unchecked source', () => {
      const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
      publish(files);
      const { errors } = validateContent(parseContent(files));
      for (const ref of SAFETY) expect(findings(errors, ref)).toHaveLength(1);
      expect(findings(errors, 'r16')[0]?.message).toMatch(
        /first at sections\.json symptoms\.seeExpert/,
      );
      expect(findings(errors, 'r12')[0]?.message).toMatch(/first at rehab\.json/);
    });

    it('only warns when the unchecked source is cited elsewhere', () => {
      const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
      publish(files);
      const { errors, warnings } = validateContent(parseContent(files));
      expect(findings(errors, 'r1')).toEqual([]);
      expect(findings(warnings, 'r1')).toHaveLength(1);
    });

    it('publishes once the safety-critical sources are checked', () => {
      const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
      publish(files);
      for (const ref of SAFETY) files[`evidence/${ref}.json`] = { ...note(ref), checked: true };
      expect(validateContent(parseContent(files)).errors).toEqual([]);
    });

    it('finds citations in every file of the bundle, including source fields', () => {
      const bundle = itbsOf(loadContent(ROOT));
      if (!bundle) throw new Error('fixture missing');
      const files = new Set(injuryCitations(bundle).map(([where]) => where.split(' ')[0]));
      expect([...files].sort()).toEqual(
        expect.arrayContaining([
          'injury.json',
          'rehab.json',
          'myths.json',
          'sections.json',
          'simulation.json',
        ]),
      );
    });
  });

  it('keeps notes out of the content hash', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const before = itbsOf(parseContent(files))?.contentHash;
    files['evidence/r1.json'] = note('r1');
    expect(itbsOf(parseContent(files))?.contentHash).toBe(before);
  });
});

describe('a short page (#203)', () => {
  const DIR = 'injuries/short';
  type Sections = {
    symptoms: {
      typical: string[];
      seeExpert: string[];
      redFlags: string[];
      differential: { difference: string; readMore?: unknown }[];
    };
    care: { do: string[]; avoid: string[] };
  };
  /** The repository's content plus one short page that cites only r1. */
  const withShort = (
    edit: (sections: Sections, injury: Record<string, unknown>) => void = () => {},
  ) => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    const injury = {
      slug: 'short',
      title: { plain: 'Đau thử', vi: 'Chấn thương thử', en: 'Test injury' },
      regions: ['ankle'],
      status: 'draft',
      review: null,
      updatedAt: '2026-12-27',
    };
    const sections = {
      symptoms: {
        where: 'Chỗ đau nằm ở đây[^r1].',
        typical: ['Dấu hiệu một[^r1].', 'Dấu hiệu hai[^r1].'],
        differential: [
          {
            condition: 'Bệnh khác',
            difference: 'Đau ở chỗ khác[^r1].',
            readMore: { label: 'bệnh khác', url: 'https://example.org/benh-khac' },
          },
          { condition: 'Bệnh khác nữa', difference: 'Đau kiểu khác[^r1].' },
        ],
        seeExpert: ['Đau kéo dài[^r1].'],
        redFlags: ['Không đi được[^r1].'],
      },
      care: { do: ['Giảm chạy lại[^r1].'], avoid: ['Nghỉ hẳn luôn[^r1].'] },
    };
    edit(sections, injury);
    files[`${DIR}/injury.json`] = injury;
    files[`${DIR}/sections.json`] = sections;
    return files;
  };
  const errorsOf = (files: Record<string, unknown>) => validateContent(parseContent(files)).errors;

  it('needs only injury.json and sections.json', () => {
    const files = withShort();
    expect(errorsOf(files)).toEqual([]);
    const bundle = parseContent(files).injuries.find((b) => b.injury.slug === 'short');
    expect(Object.keys(bundle ?? {}).sort()).toEqual(['contentHash', 'injury', 'sections']);
  });

  it('may have a simulation, and with it a narration (ADR 0021)', () => {
    const files = withShort();
    const parts = () =>
      Object.keys(parseContent(files).injuries.find((b) => b.injury.slug === 'short') ?? {});
    files[`${DIR}/simulation.json`] = files['injuries/achilles/simulation.json'];
    expect(errorsOf(files)).toEqual([]);
    expect(parts()).toContain('simulation');
    expect(parts()).not.toContain('tour');
    files[`${DIR}/simulation.json`] = files['injuries/itbs/simulation.json'];
    files[`${DIR}/tour.json`] = files['injuries/itbs/tour.json'];
    expect(errorsOf(files)).toEqual([]);
    expect(parts()).toContain('tour');
  });

  it('with a narration but no simulation, names the missing file', () => {
    const files = withShort();
    files[`${DIR}/tour.json`] = files['injuries/itbs/tour.json'];
    expect(() => parseContent(files)).toThrow(`${DIR}/simulation.json: file is missing`);
  });

  it.each(['simulation', 'tour', 'rehab', 'myths'])('a full page still needs %s.json', (name) => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    delete files[`injuries/itbs/${name}.json`];
    expect(() => parseContent(files)).toThrow(`injuries/itbs/${name}.json: file is missing`);
  });

  it('rejects a file or a field of a full page', () => {
    const files = withShort();
    files[`${DIR}/myths.json`] = [];
    expect(() => parseContent(files)).toThrow(`${DIR}/myths.json: not part of a short page`);
    expect(() =>
      parseContent(withShort((_, injury) => Object.assign(injury, { featuredTerms: [] }))),
    ).toThrow(/featuredTerms/);
    expect(() =>
      parseContent(withShort((s) => Object.assign(s, { causes: { title: 'Vì sao' } }))),
    ).toThrow(/causes/);
  });

  it('allows at most three things to do', () => {
    expect(() =>
      parseContent(withShort((s) => s.care.do.push(...Array(3).fill('Thêm một việc[^r1].')))),
    ).toThrow(/care\.do/);
  });

  it('fails when a claim has no source, and a reading link does not count as one', () => {
    const errors = errorsOf(
      withShort((s) => {
        s.symptoms.typical[1] = 'Dấu hiệu không có nguồn.';
        s.care.avoid[0] = 'Lời khuyên không có nguồn.';
        const [first] = s.symptoms.differential;
        if (first) first.difference = 'Điểm khác không có nguồn.';
      }),
    );
    expect(errors.map((e) => e.message)).toEqual([
      'symptoms.typical.1: must cite a source',
      'symptoms.differential.0.difference: must cite a source',
      'care.avoid.0: must cite a source',
    ]);
  });

  it('takes only an https address as a reading link', () => {
    const link = (url: string) =>
      withShort((s) => {
        const [first] = s.symptoms.differential;
        if (first) first.readMore = { label: 'bệnh khác', url };
      });
    expect(() => parseContent(link('javascript:alert(1)'))).toThrow(/readMore\.url/);
  });

  it("takes this site's own page as a reading link, when that page exists", () => {
    const link = (url: string) =>
      withShort((s) => {
        const [first] = s.symptoms.differential;
        if (first) first.readMore = { label: 'bệnh khác', url };
      });
    expect(errorsOf(link('/itbs'))).toEqual([]);
    expect(errorsOf(link('/khong-co')).map((e) => e.message)).toEqual([
      'symptoms.differential.0.readMore.url: no page "/khong-co"',
    ]);
    for (const url of ['//example.org', '/itbs/../x', 'itbs'])
      expect(() => parseContent(link(url))).toThrow(/readMore\.url/);
  });

  it.each([
    ['symptoms.seeExpert.0', (s: Sections) => s.symptoms.seeExpert],
    ['symptoms.redFlags.0', (s: Sections) => s.symptoms.redFlags],
    ['care.do.0', (s: Sections) => s.care.do],
    ['care.avoid.0', (s: Sections) => s.care.avoid],
  ])('once published, %s must cite a source with a checked note', (where, list) => {
    const files = withShort((s, injury) => {
      injury.status = 'published';
      list(s)[0] = 'Một câu quan trọng[^r2].';
    });
    // Every other claim cites r1, which is checked here.
    const checkedNote = (source: string) => ({
      source,
      studyType: 'Nghiên cứu',
      supports: ['Một phát hiện.'],
      doesNotSupport: [],
      limits: [],
      checked: true,
    });
    files['evidence/r1.json'] = checkedNote('r1');
    const [error, ...others] = errorsOf(files);
    expect(others).toEqual([]);
    expect(error?.file).toBe(DIR);
    expect(error?.message).toContain(`cites r2 (once, first at sections.json ${where})`);
    files['evidence/r2.json'] = checkedNote('r2');
    expect(errorsOf(files)).toEqual([]);
  });
});

describe('the achilles-pull model (#253)', () => {
  type Sim = {
    note: string;
    ways: Record<'walk' | 'slow' | 'fast', { text: string; peakAt: number }>;
    moments: Record<string, { text: string }>;
    why: { text: string };
  };
  const edited = (edit: (sim: Sim) => void) => {
    const files = clone(readContentFiles(ROOT)) as Record<string, unknown>;
    edit(files['injuries/achilles/simulation.json'] as Sim);
    return files;
  };

  it('must cite a source for each comparison, for why it hurts, and in its note', () => {
    const files = edited((sim) => {
      sim.note = 'Không có nguồn.';
      sim.ways.slow.text = 'Gân bị kéo mạnh gần gấp đôi lúc đi bộ.';
      sim.why.text = 'Mỗi bước chạy, gân bị kéo một lần.';
    });
    expect(validateContent(parseContent(files)).errors.map((e) => e.message)).toEqual([
      'note: must cite a source',
      'ways.slow.text: must cite a source',
      'why.text: must cite a source',
    ]);
  });

  it('rejects an unknown source in any of its texts', () => {
    const files = edited((sim) => {
      const { land } = sim.moments;
      if (land) land.text = 'Gân bắt đầu bị kéo[^r999].';
    });
    expect(validateContent(parseContent(files)).errors.map((e) => e.message)).toEqual([
      'moments.land.text: cites unknown source [^r999]',
    ]);
  });

  it('needs a peak inside the contact', () => {
    expect(() =>
      parseContent(edited((sim) => Object.assign(sim.ways.walk, { peakAt: 1 }))),
    ).toThrow(/ways\.walk\.peakAt/);
  });

  const narrated = (enter: object, actions: object[] = []) => {
    const files = edited(() => {});
    files['injuries/achilles/tour.json'] = {
      locale: 'vi',
      steps: [
        { id: 's1', title: 'Thử', enter, lines: [{ id: 's1-l1', text: 'Câu thử.', actions }] },
      ],
    };
    return validateContent(parseContent(files)).errors.map((e) => e.message);
  };

  it('lets a narration point at a part without a term, and rejects an unknown one', () => {
    for (const part of MODEL_PARTS['achilles-pull'])
      expect(narrated({ highlight: part }, [{ type: 'highlight', structure: part }])).toEqual([]);
    expect(
      narrated({ highlight: 'heel' }, [{ type: 'highlight', structure: 'plantaris' }]),
    ).toEqual([
      's1.enter.highlight: unknown term or model part "heel"',
      's1-l1: unknown term or model part "plantaris"',
    ]);
  });

  it('names no part like a dictionary term, so a name means one thing', () => {
    const terms = parseContent(readContentFiles(ROOT)).terms.map((t) => t.id);
    for (const part of Object.values(MODEL_PARTS).flat()) expect(terms).not.toContain(part);
  });

  it('a narration moves only what its model has', () => {
    const tween = (param: string, to: number) => ({ type: 'tween', param, to, ms: 100 });
    expect(
      narrated({ way: 'fast', moment: 0.5 }, [
        tween('moment', 1),
        { type: 'way', way: 'walk' },
        { type: 'play' },
      ]),
    ).toEqual([]);
    expect(narrated({ kneeAngle: 30 }, [tween('hipDrop', 5)])).toEqual([
      's1.enter: this model has no "kneeAngle"',
      's1-l1: this model has no "hipDrop"',
    ]);
    expect(() => narrated({}, [tween('moment', 1.2)])).toThrow(/tour\.json/);

    const files = edited(() => {});
    const itbs = files['injuries/itbs/tour.json'] as { steps: { id: string; enter: object }[] };
    const first = itbs.steps[0];
    if (!first) throw new Error('ITBS has no first step');
    Object.assign(first.enter, { moment: 0.5 });
    expect(validateContent(parseContent(files)).errors.map((e) => e.message)).toEqual([
      `${first.id}.enter: this model has no "moment"`,
    ]);
  });

  it('rejects a narration that asks for a run mode of the knee', () => {
    const files = edited(() => {});
    files['injuries/achilles/tour.json'] = {
      locale: 'vi-VN',
      steps: [
        {
          id: 's1',
          title: 'Thử',
          enter: { mode: 'flat' },
          lines: [{ id: 's1-l1', text: 'Câu thử.' }],
        },
      ],
    };
    expect(validateContent(parseContent(files)).errors.map((e) => e.message)).toEqual([
      's1.enter.mode: "flat" is not a run mode of this injury',
    ]);
  });
});

describe('schema errors', () => {
  it('reports unknown fields and bad values with their file', () => {
    const files = clone(readContentFiles(ROOT)) as Record<string, Record<string, unknown>>;
    const term = files['terms/itb.json'];
    if (!term) throw new Error('fixture missing');
    term.category = 'ligament';
    term.surprise = true;
    try {
      parseContent(files);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ContentParseError);
      const files = (err as ContentParseError).issues.map((i) => i.file);
      expect(new Set(files)).toEqual(new Set(['terms/itb.json']));
    }
  });

  const parseError = (file: string, key: string, value: unknown): string => {
    const files = clone(readContentFiles(ROOT)) as Record<string, Record<string, unknown>>;
    const target = files[file];
    if (!target) throw new Error('fixture missing');
    target[key] = value;
    try {
      parseContent(files);
    } catch (err) {
      return (err as Error).message;
    }
    return 'no error';
  };

  describe('pf-compression model (#121)', () => {
    const withPf = (comparison: unknown) => {
      const files = clone(readContentFiles(ROOT)) as Record<string, Record<string, unknown>>;
      const itb = files['injuries/itbs/simulation.json'];
      if (!itb) throw new Error('fixture missing');
      files['injuries/itbs/simulation.json'] = {
        model: 'pf-compression',
        note: 'Minh họa định tính.',
        sources: ['r28'],
        comparison,
        gait: itb.gait,
      };
      return files;
    };
    const tiles = [
      { minDeg: 0, maxDeg: 37, squatVsExtension: 'lower', source: 'r28' },
      { minDeg: 38, maxDeg: 52, squatVsExtension: 'similar', source: 'r28' },
      { minDeg: 53, maxDeg: 90, squatVsExtension: 'higher', source: 'r28' },
    ];
    const errorsOf = (files: Record<string, unknown>) =>
      validateContent(parseContent(files)).errors.map((e) => e.message);

    it('accepts comparison bands that tile 0–90°, each with a known source', () => {
      expect(errorsOf(withPf(tiles))).toEqual([]);
    });

    it('rejects a gap, an overlap and an unknown source', () => {
      const gap = [tiles[0], tiles[2]];
      expect(errorsOf(withPf(gap))).toContain('comparison: gap 38–52°');
      const overlap = [tiles[0], { ...tiles[1], minDeg: 30 }, tiles[2]];
      expect(errorsOf(withPf(overlap))).toContain('comparison.1: overlaps the band before');
      const unknown = [tiles[0], tiles[1], { ...tiles[2], source: 'r999' }];
      expect(errorsOf(withPf(unknown)).join('\n')).toMatch(/r999/);
    });

    it('rejects a comparison word it does not know', () => {
      const files = withPf([{ ...tiles[0], maxDeg: 90, squatVsExtension: 'much-higher' }]);
      expect(() => parseContent(files)).toThrow(/squatVsExtension/);
    });
  });

  it('names the valid simulation models when the model is unknown (ADR 0017)', () => {
    expect(parseError('injuries/itbs/simulation.json', 'model', 'pf-nope')).toMatch(
      /simulation\.json: model: model must be one of: itb-compression/,
    );
  });

  it('accepts only regions from the fixed list, and at least one', () => {
    expect(parseError('injuries/itbs/injury.json', 'regions', ['knee-front'])).toMatch(
      /expected one of "knee-anterior".*"foot"/,
    );
    // ADR 0020 split the lower leg into the spots a reader can point at.
    expect(parseError('injuries/itbs/injury.json', 'regions', ['lower-leg'])).toMatch(
      /expected one of .*"thigh-posterior"\|"shin"\|"calf"\|"achilles"\|"ankle"\|"heel"\|"foot"/,
    );
    expect(parseError('injuries/itbs/injury.json', 'regions', [])).not.toBe('no error');
    expect(parseError('injuries/itbs/injury.json', 'regions', ['knee-lateral', 'hip'])).toBe(
      'no error',
    );
  });
});

describe('helpers', () => {
  it('stableStringify ignores key order', () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(
      stableStringify({ a: [2, { c: 2, d: 1 }], b: 1 }),
    );
  });
  it('sourceRefs finds every reference', () => {
    expect(sourceRefs('a[^r1] b[^r12][^r3]')).toEqual(['r1', 'r12', 'r3']);
  });
});

describe('narration (ADR 0014)', () => {
  const tour = itbsOf(loadContent(ROOT))?.tour;
  if (!tour) throw new Error('no tour in repository content');
  const lines = tour.steps.flatMap((s) => s.lines);
  const FILE = 'narration/itbs/manifest.json';

  /** A manifest and file list that match the tour, for one voice. */
  const upToDate = () => {
    const manifest: NarrationManifest = {
      voices: {
        'ngoc-huyen': {
          label: 'Ngọc Huyền',
          gender: 'nu',
          region: 'bac',
          lines: Object.fromEntries(
            lines.map((l) => [l.id, { textSha256: textSha256(l.text), settings: { preset: 'x' } }]),
          ),
        },
      },
    };
    return { manifest, files: lines.map((l) => `ngoc-huyen/${l.id}.ogg`) };
  };

  it('hashes text the same way as tools/narration (UTF-8, no normalisation)', () => {
    expect(textSha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    // From Python: hashlib.sha256(text.encode()).hexdigest()
    expect(textSha256('Chào bạn. Đây là mô hình chân phải, nhìn từ mặt ngoài.')).toBe(
      '0ce4f07c2cebaadd63c9832cae069e49c7b8e714933dfbdbd35a7bbc2276b12f',
    );
  });

  it('passes when every line of every voice matches', () => {
    const { manifest, files } = upToDate();
    expect(validateNarration(tour, manifest, files, FILE)).toEqual([]);
  });

  it('fails when a line text no longer matches its hash, naming voice and line', () => {
    const { manifest, files } = upToDate();
    const edited = clone(tour);
    const first = edited.steps[0]?.lines[0];
    if (!first) throw new Error('empty tour');
    first.text += ' Thêm.';
    expect(validateNarration(edited, manifest, files, FILE)).toEqual([
      { file: FILE, message: `ngoc-huyen/${first.id}: text changed since its audio was generated` },
    ]);
  });

  it('fails when a voice has no file or no manifest entry for a line', () => {
    const { manifest, files } = upToDate();
    const [a, b] = lines;
    if (!a || !b) throw new Error('tour too short');
    delete manifest.voices['ngoc-huyen']?.lines[b.id];
    const issues = validateNarration(
      tour,
      manifest,
      files.filter((f) => f !== `ngoc-huyen/${a.id}.ogg`),
      FILE,
    );
    expect(issues).toEqual([
      { file: FILE, message: `ngoc-huyen/${a.id}: no audio file` },
      { file: FILE, message: `ngoc-huyen/${b.id}: not in the manifest` },
    ]);
  });

  it('fails when a file or manifest entry has no line in the tour', () => {
    const { manifest, files } = upToDate();
    const voice = manifest.voices['ngoc-huyen'];
    if (!voice) throw new Error('no voice');
    voice.lines['s99-l1'] = { textSha256: textSha256('gone'), settings: {} };
    const issues = validateNarration(tour, manifest, [...files, 'ngoc-huyen/s99-l2.ogg'], FILE);
    expect(issues).toEqual([
      { file: FILE, message: 'ngoc-huyen/s99-l1: no such line in tour.json' },
      { file: FILE, message: 'ngoc-huyen/s99-l2: no such line in tour.json' },
    ]);
  });

  it('fails when a file belongs to a voice the manifest does not list', () => {
    const { manifest, files } = upToDate();
    const [a] = lines;
    if (!a) throw new Error('empty tour');
    expect(validateNarration(tour, manifest, [...files, `truc-ly/${a.id}.ogg`], FILE)).toEqual([
      { file: FILE, message: `truc-ly/${a.id}: voice is not in the manifest` },
    ]);
  });

  it('rejects a malformed manifest', () => {
    expect(
      narrationManifestSchema.safeParse({ voices: { x: { label: 'X', lines: { a: {} } } } })
        .success,
    ).toBe(false);
  });

  it('requires each voice to state a known gender and region', () => {
    const { manifest } = upToDate();
    expect(narrationManifestSchema.safeParse(manifest).success).toBe(true);
    const voice = manifest.voices['ngoc-huyen'];
    if (!voice) throw new Error('no voice');
    const without = { voices: { 'ngoc-huyen': { label: voice.label, lines: voice.lines } } };
    expect(narrationManifestSchema.safeParse(without).success).toBe(false);
    const unknown = { voices: { 'ngoc-huyen': { ...voice, region: 'tay' } } };
    expect(narrationManifestSchema.safeParse(unknown).success).toBe(false);
  });

  it('reads a manifest and its files from disk, and nothing when there is no manifest', () => {
    const dir = mkdtempSync(join(tmpdir(), 'narration-'));
    expect(readNarration(dir)).toBeUndefined();
    const { manifest } = upToDate();
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
    mkdirSync(join(dir, 'ngoc-huyen'));
    writeFileSync(join(dir, 'ngoc-huyen', 's1-l1.ogg'), '');
    writeFileSync(join(dir, 'ngoc-huyen', 'notes.txt'), '');
    expect(readNarration(dir)).toEqual({ manifest, files: ['ngoc-huyen/s1-l1.ogg'] });
  });
});
