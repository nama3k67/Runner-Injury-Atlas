import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase id');
const sourceId = z.string().regex(/^r\d+$/, 'source id like r12');

export const CAMERAS = ['lateral', 'front', 'knee', 'hip'] as const;
export const cameraSchema = z.enum(CAMERAS);
export const runModeSchema = z.enum(['manual', 'flat', 'down', 'fast']);

export const sourceSchema = z.object({
  id: sourceId,
  citation: z.string().min(10),
  url: z.url(),
});
export type Source = z.infer<typeof sourceSchema>;

/**
 * What one source can and cannot carry (ADR 0012, item 5), in
 * content/evidence/<source id>.json. For the people who check claims, not for
 * readers: the web bundle skips these files and the content hash ignores them.
 * `checked` is the maintainer's word that they read the source against the
 * note; the guard hook keeps agents from setting it.
 */
export const evidenceNoteSchema = z
  .object({
    source: sourceId,
    studyType: z.string().min(3),
    supports: z.array(z.string().min(5)).min(1),
    doesNotSupport: z.array(z.string().min(5)),
    limits: z.array(z.string().min(5)),
    checked: z.boolean(),
  })
  .strict();
export type EvidenceNote = z.infer<typeof evidenceNoteSchema>;

export const sceneHintSchema = z
  .object({
    structure: id.optional(),
    camera: cameraSchema.optional(),
    kneeAngle: z.number().min(0).max(90).optional(),
    hipDrop: z.number().min(0).max(10).optional(),
  })
  .strict();

export const termSchema = z
  .object({
    id,
    vi: z.string().min(2),
    en: z.string().min(2),
    category: z.enum(['structure', 'muscle', 'bone', 'concept', 'test']),
    short: z.string().min(10),
    /** Markdown. Source references are written as [^r12]. */
    body: z.string().min(10),
    related: z.array(id),
    injuries: z.record(
      id,
      z.object({ role: z.string().min(5), scene: sceneHintSchema.optional() }).strict(),
    ),
  })
  .strict();
export type Term = z.infer<typeof termSchema>;

export const reviewStampSchema = z
  .object({
    reviewerName: z.string().min(2),
    reviewerTitle: z.string().min(2),
    reviewedAt: z.iso.date(),
    /** sha256 of the reviewed content (see contentHash in load.ts). */
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

/**
 * Where an injury is commonly felt (ADR 0020). A fixed list, so injuries can be
 * listed by region at build time.
 */
export const REGIONS = [
  'knee-anterior',
  'knee-medial',
  'knee-lateral',
  'knee-posterior',
  'hip',
  'thigh-posterior',
  'shin',
  'calf',
  'achilles',
  'ankle',
  'heel',
  'foot',
] as const;
export const regionSchema = z.enum(REGIONS);
export type Region = z.infer<typeof regionSchema>;

export const injurySchema = z
  .object({
    slug: id,
    title: z
      .object({
        /** The page title: where it hurts, in plain words. */
        plain: z.string().min(2),
        /** The medical name in Vietnamese, with the usual abbreviation in brackets. */
        vi: z.string().min(2),
        en: z.string().min(2),
      })
      .strict(),
    regions: z.array(regionSchema).min(1),
    /** published: the maintainer has read the page and checked its safety-critical sources. */
    status: z.enum(['draft', 'published']),
    /** Always null (ADR 0019). The field goes when the reviews feature is removed. */
    review: reviewStampSchema.nullable(),
    summary: z.string().min(20),
    summarySources: z.array(sourceId).min(1),
    anatomyModel: id,
    structures: z.array(z.string().min(1)).min(1),
    featuredTerms: z.array(id),
    updatedAt: z.iso.date(),
  })
  .strict();
export type Injury = z.infer<typeof injurySchema>;

/** `injury.json` of a short page (INJ-7): no summary, and no parts linked to dictionary terms. */
export const shortInjurySchema = injurySchema.omit({
  summary: true,
  summarySources: true,
  anatomyModel: true,
  structures: true,
  featuredTerms: true,
});
export type ShortInjury = z.infer<typeof shortInjurySchema>;

export const rehabSchema = z
  .object({
    painRule: z.object({ acceptableMax: z.number().int().min(0).max(10), source: sourceId }),
    phases: z
      .array(
        z
          .object({
            id,
            label: z.string(),
            title: z.string(),
            focus: z.string(),
            goal: z.string().min(10),
            do: z.array(z.string()).min(1),
            avoid: z.array(z.string()),
            /** Criterion to move on. Rehab progresses by criteria, never by dates. */
            gate: z.string().min(5),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type Rehab = z.infer<typeof rehabSchema>;

export const mythsSchema = z.array(
  z.object({ id, myth: z.string().min(5), fact: z.string().min(20) }).strict(),
);
export type Myths = z.infer<typeof mythsSchema>;

/** Wait this long after the line starts, for a line that moves the scene twice. */
const afterMs = z.number().int().positive().optional();
/** The ways of moving a foot contact is shown for (ADR 0021). */
const contactWaySchema = z.enum(['walk', 'slow', 'fast']);
/** A dictionary term, or a part of the model that has none (`MODEL_PARTS`). */
const shownPart = z.string().regex(/^[a-zA-Z0-9-]+$/, 'a term id or a model part');
const tourActionSchema = z.discriminatedUnion('type', [
  z.discriminatedUnion('param', [
    z
      .object({
        type: z.literal('tween'),
        param: z.enum(['kneeAngle', 'hipDrop']),
        to: z.number(),
        ms: z.number().int().positive(),
        afterMs,
      })
      .strict(),
    z
      .object({
        type: z.literal('tween'),
        /** Where in the foot contact, for a model driven by one (ADR 0021). */
        param: z.literal('moment'),
        to: z.number().min(0).max(1),
        ms: z.number().int().positive(),
        afterMs,
      })
      .strict(),
  ]),
  z.object({ type: z.literal('highlight'), structure: shownPart, afterMs }).strict(),
  z.object({ type: z.literal('way'), way: contactWaySchema, afterMs }).strict(),
  /** The foot contact plays over and over, until something else sets the moment. */
  z.object({ type: z.literal('play'), afterMs }).strict(),
  z.object({ type: z.literal('mode'), mode: runModeSchema, afterMs }).strict(),
]);

export const tourSchema = z
  .object({
    locale: z.string().min(2),
    steps: z
      .array(
        z
          .object({
            id,
            title: z.string().min(2),
            enter: z
              .object({
                camera: cameraSchema.optional(),
                mode: runModeSchema.optional(),
                kneeAngle: z.number().min(0).max(90).optional(),
                hipDrop: z.number().min(0).max(10).optional(),
                way: contactWaySchema.optional(),
                moment: z.number().min(0).max(1).optional(),
                highlight: shownPart.nullable().optional(),
                showTension: z.boolean().optional(),
              })
              .strict(),
            lines: z
              .array(
                z
                  .object({
                    id,
                    text: z.string().min(5),
                    actions: z.array(tourActionSchema).optional(),
                  })
                  .strict(),
              )
              .min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type Tour = z.infer<typeof tourSchema>;

const keyframe = z.object({ phase: z.number().min(0).max(1), deg: z.number() }).strict();
/**
 * Simulation models (ADR 0017, 0021). Every model shares `model`, `note` and `sources`. `gait` and
 * the insight `bands` belong to the models the knee drives; the rest belongs to one model. A new
 * model is one more member of the union below.
 */
const SIM_MODELS = ['itb-compression', 'pf-compression', 'achilles-pull'] as const;
const insightBand = z
  .object({
    minDeg: z.number().int().min(0).max(90),
    maxDeg: z.number().int().min(0).max(90),
    text: z.string().min(10),
  })
  .strict();

/** The run modes an injury has: any of flat, down, fast, at least one (#157). */
const gaitSchema = z
  .partialRecord(
    runModeSchema.exclude(['manual']),
    z
      .object({
        stanceEnd: z.number().min(0).max(1),
        keyframes: z.array(keyframe).min(2),
        /** What the reader should notice in this mode. Cites its sources. */
        explanation: z.string().min(20),
      })
      .strict(),
  )
  .refine((gait) => Object.keys(gait).length > 0, 'needs at least one run mode');

export const itbCompressionSchema = z
  .object({
    model: z.literal('itb-compression'),
    note: z.string(),
    sources: z.array(sourceId).min(1),
    impingementZone: z.object({ minDeg: z.number(), maxDeg: z.number() }).strict(),
    compression: z
      .object({
        peakDeg: z.number(),
        widthDeg: z.number().positive(),
        baseline: z.number().min(0).max(1),
        hipDropGain: z.number().min(0).max(1),
        hipDropMaxDeg: z.number().positive(),
      })
      .strict(),
    gait: gaitSchema,
    /**
     * The live insight box (#89): what happens at each knee-angle band, from v0.3. Bands are
     * whole degrees, both ends included, and must tile 0–90° (validate.ts).
     */
    insight: z
      .object({
        bands: z.array(insightBand).min(1),
        /** Added under the band text once the hip drop reaches `minDeg`. */
        hipDrop: z.object({ minDeg: z.number().positive(), text: z.string().min(10) }).strict(),
      })
      .strict()
      .optional(),
  })
  .strict();

/**
 * Patellofemoral pain: how the squat compares with knee extension (the leg-extension
 * machine) for patellofemoral joint stress at each knee angle. Ordinal only, because the
 * source available gives the comparison and not the magnitudes (#121).
 */
export const pfCompressionSchema = z
  .object({
    model: z.literal('pf-compression'),
    note: z.string(),
    sources: z.array(sourceId).min(1),
    /** Whole-degree bands tiling 0–90° (validate.ts), each with the source of its comparison. */
    comparison: z
      .array(
        z
          .object({
            minDeg: z.number().int().min(0).max(90),
            maxDeg: z.number().int().min(0).max(90),
            /** The squat's joint stress against knee extension's at the same angle. */
            squatVsExtension: z.enum(['higher', 'similar', 'lower']),
            source: sourceId,
          })
          .strict(),
      )
      .min(1),
    gait: gaitSchema,
    insight: z
      .object({ bands: z.array(insightBand).min(1) })
      .strict()
      .optional(),
  })
  .strict();

const contactWay = z
  .object({
    /** The speed as a reader knows it: "Chạy chậm, khoảng 6:13/km". */
    pace: z.string().min(5),
    /** The largest pull. Only the ratio between the ways is used; the page never prints it. */
    peakPull: z.number().positive(),
    /** Moment of the contact at which the pull is largest: 0 is landing, 1 is leaving the ground. */
    peakAt: z.number().gt(0).lt(1),
    /** How it compares with the other ways. Cites its source. */
    text: z.string().min(10),
  })
  .strict();
const contactMoment = z.object({ title: z.string().min(3), text: z.string().min(10) }).strict();

/**
 * Achilles tendinopathy: the pull on the tendon through one foot contact, for three ways of
 * moving (#248). Driven by the moment in the contact, not by the knee (ADR 0021).
 */
export const achillesPullSchema = z
  .object({
    model: z.literal('achilles-pull'),
    note: z.string(),
    sources: z.array(sourceId).min(1),
    ways: z.object({ walk: contactWay, slow: contactWay, fast: contactWay }).strict(),
    /** What happens as the contact goes on: landing, loading, the peak, pushing off. */
    moments: z
      .object({
        land: contactMoment,
        load: contactMoment,
        peak: contactMoment,
        push: contactMoment,
      })
      .strict(),
    /** "Vậy vì sao đau?", under the simulation. Cites its sources. */
    why: z.object({ title: z.string().min(3), text: z.string().min(20) }).strict(),
  })
  .strict();

/**
 * Parts of a model that a narration can point at though they have no dictionary term (ADR 0021).
 * The names are the rig's.
 */
export const MODEL_PARTS: Readonly<Record<(typeof SIM_MODELS)[number], readonly string[]>> = {
  'itb-compression': [],
  'pf-compression': [],
  'achilles-pull': ['calf', 'achilles', 'soreSpot', 'heelBone'],
};

export const simulationSchema = z.discriminatedUnion(
  'model',
  [itbCompressionSchema, pfCompressionSchema, achillesPullSchema],
  {
    error: (issue) =>
      issue.code === 'invalid_union' ? `model must be one of: ${SIM_MODELS.join(', ')}` : undefined,
  },
);
export type Simulation = z.infer<typeof simulationSchema>;
/** The simulations driven by the knee angle: the ones with a stride to play (ADR 0021). */
export type KneeSimulation = Extract<Simulation, { gait: unknown }>;
/** The simulations driven by the moment in a foot contact (ADR 0021). */
export type ContactSimulation = Extract<Simulation, { moments: unknown }>;

const heading = z.string().min(2);
/** A sentence that makes a medical claim. Validation requires a [^rN] in it. */
const claim = z.string().min(10);

const differentialItem = z
  .object({
    condition: heading,
    difference: claim,
    /**
     * "Đọc thêm": explains the other condition. A reading link, never a source. An https
     * address, or "/slug" for this site's own page; validate.ts checks that page exists.
     */
    readMore: z
      .object({
        label: heading,
        url: z.union([z.url({ protocol: /^https$/ }), z.string().regex(/^\/[a-z0-9-]+$/)]),
      })
      .strict()
      .optional(),
  })
  .strict();

/** The long-form sections of an injury page: mechanism, causes, symptoms, clinical tests. */
export const sectionsSchema = z
  .object({
    mechanism: z
      .object({
        title: heading,
        /** Optional while it waits for a source. */
        intro: claim.optional(),
        /** The friction hypothesis the evidence replaced. Optional while it waits for a source. */
        oldHypothesis: z
          .object({ label: heading, title: heading, text: claim })
          .strict()
          .optional(),
        evidence: z
          .object({ label: heading, title: heading, points: z.array(claim).min(1) })
          .strict(),
        whyItMatters: z.object({ title: heading, text: claim }).strict(),
      })
      .strict(),
    causes: z
      .object({
        title: heading,
        intro: claim,
        items: z.array(z.object({ title: heading, text: claim }).strict()).min(1),
      })
      .strict(),
    symptoms: z
      .object({
        title: heading,
        typical: z.array(claim).min(1),
        /** "Nên đi khám nếu": signs that can wait for an appointment. */
        seeExpert: z.array(claim),
        /** "Đi khám ngay nếu". Each list may be empty while its claims wait for a source. */
        redFlags: z.array(claim),
        differential: z.array(differentialItem),
      })
      .strict(),
    tests: z
      .object({
        title: heading,
        intro: claim,
        items: z
          .array(
            z
              .object({
                id,
                name: heading,
                en: heading,
                text: claim,
                /** "Xem góc …° trên 3D": open this term with the knee at this angle. */
                scene: z
                  .object({ term: id, kneeAngle: z.number().min(0).max(90) })
                  .strict()
                  .optional(),
              })
              .strict(),
          )
          .min(1),
      })
      .strict(),
  })
  .strict();
export type Sections = z.infer<typeof sectionsSchema>;

/** Every claim in the sections with where it sits, for the citation rules. */
export const sectionClaims = (s: Sections): [where: string, text: string][] => [
  ...(s.mechanism.intro ? [['mechanism.intro', s.mechanism.intro] as [string, string]] : []),
  ...(s.mechanism.oldHypothesis
    ? [['mechanism.oldHypothesis.text', s.mechanism.oldHypothesis.text] as [string, string]]
    : []),
  ...s.mechanism.evidence.points.map((t, i): [string, string] => [
    `mechanism.evidence.points.${i}`,
    t,
  ]),
  ['mechanism.whyItMatters.text', s.mechanism.whyItMatters.text],
  ['causes.intro', s.causes.intro],
  ...s.causes.items.map((c, i): [string, string] => [`causes.items.${i}.text`, c.text]),
  ...s.symptoms.typical.map((t, i): [string, string] => [`symptoms.typical.${i}`, t]),
  ...s.symptoms.seeExpert.map((t, i): [string, string] => [`symptoms.seeExpert.${i}`, t]),
  ...s.symptoms.redFlags.map((t, i): [string, string] => [`symptoms.redFlags.${i}`, t]),
  ...s.symptoms.differential.map((d, i): [string, string] => [
    `symptoms.differential.${i}.difference`,
    d.difference,
  ]),
  ['tests.intro', s.tests.intro],
  ...s.tests.items.map((t, i): [string, string] => [`tests.items.${i}.text`, t.text]),
];

/**
 * `sections.json` of a short page (INJ-7), in reading order. The counts are those of
 * references/short-page.md in the /add-injury skill.
 */
export const shortSectionsSchema = z
  .object({
    symptoms: z
      .object({
        /** Where the part is on the body. */
        where: claim,
        typical: z.array(claim).min(2).max(4),
        differential: z.array(differentialItem).min(2).max(3),
        seeExpert: z.array(claim).min(1),
        redFlags: z.array(claim).min(1),
      })
      .strict(),
    care: z
      .object({
        do: z.array(claim).min(1).max(3),
        avoid: z.array(claim).min(1).max(3),
        /** How long it takes, when a source says so. */
        outlook: claim.optional(),
      })
      .strict(),
  })
  .strict();
export type ShortSections = z.infer<typeof shortSectionsSchema>;

/** `sectionClaims` for a short page. */
export const shortSectionClaims = ({
  symptoms,
  care,
}: ShortSections): [where: string, text: string][] => {
  const list = (path: string, items: readonly string[]) =>
    items.map((t, i): [string, string] => [`${path}.${i}`, t]);
  return [
    ['symptoms.where', symptoms.where],
    ...list('symptoms.typical', symptoms.typical),
    ...symptoms.differential.map((d, i): [string, string] => [
      `symptoms.differential.${i}.difference`,
      d.difference,
    ]),
    ...list('symptoms.seeExpert', symptoms.seeExpert),
    ...list('symptoms.redFlags', symptoms.redFlags),
    ...list('care.do', care.do),
    ...list('care.avoid', care.avoid),
    ...(care.outlook ? [['care.outlook', care.outlook] as [string, string]] : []),
  ];
};

export interface FullInjuryBundle {
  injury: Injury;
  rehab: Rehab;
  myths: Myths;
  tour: Tour;
  simulation: Simulation;
  sections: Sections;
  /** sha256 over the injury's files and the terms it uses. */
  contentHash: string;
}

/**
 * A short page (INJ-7): `if (bundle.rehab)` tells it from a full one. It may have a simulation, and
 * with it a narration (ADR 0021).
 */
export interface ShortInjuryBundle {
  injury: ShortInjury;
  sections: ShortSections;
  rehab?: undefined;
  myths?: undefined;
  tour?: Tour;
  simulation?: Simulation;
  contentHash: string;
}

export type InjuryBundle = FullInjuryBundle | ShortInjuryBundle;

/**
 * apps/web/public/narration/<injury>/manifest.json, written by tools/narration (ADR 0014).
 * The audio of a line is <voice id>/<line id>.ogg next to it. `textSha256` is the sha256 of
 * the line's text as tour.json holds it; `settings` are the generator's, compared by the tool.
 * `durationMs` is the audio's length, for the tour button's duration (#151).
 */
export const narrationManifestSchema = z
  .object({
    voices: z.record(
      id,
      z
        .object({
          label: z.string().min(2),
          /** For grouping in the voice menu (#55); values follow the TTS presets' labels. */
          gender: z.enum(['nu', 'nam']),
          /** Accent region. */
          region: z.enum(['bac', 'trung', 'nam']),
          lines: z.record(
            id,
            z
              .object({
                textSha256: z.string().regex(/^[a-f0-9]{64}$/),
                settings: z.record(z.string(), z.union([z.string(), z.number()])),
                durationMs: z.number().int().positive().optional(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict();
export type NarrationManifest = z.infer<typeof narrationManifestSchema>;

export interface Content {
  sources: Source[];
  evidence: EvidenceNote[];
  terms: Term[];
  injuries: InjuryBundle[];
}
