import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Issue } from './parse';
import {
  type Content,
  type FullInjuryBundle,
  MODEL_PARTS,
  type NarrationManifest,
  sectionClaims,
  shortSectionClaims,
  type Tour,
} from './schemas';

export interface ValidationReport {
  errors: Issue[];
  warnings: Issue[];
}

const SOURCE_REF = /\[\^(r\d+)\]/g;

/** Every [^rN] reference found in a string. */
export function sourceRefs(text: string): string[] {
  return [...text.matchAll(SOURCE_REF)].map((m) => m[1] as string);
}

/**
 * Cross-file rules that a schema cannot express. Errors block CI; warnings are
 * printed for the human reviewer.
 *
 * These rules are the automated half of publishing (ADR 0019): a claim cannot
 * cite a source that does not exist, and on a published page the claims that can
 * hurt someone rest only on sources the maintainer has checked.
 */
export function validateContent(content: Content): ValidationReport {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const sourceIds = new Set(content.sources.map((s) => s.id));
  const termIds = new Set(content.terms.map((t) => t.id));
  const slugs = new Set(content.injuries.map((b) => b.injury.slug));
  const usedSources = new Set<string>();

  /** Whole-degree bands, both ends included, that must tile the slider's 0–90° exactly once. */
  const checkTiles = (
    file: string,
    path: string,
    bands: readonly { minDeg: number; maxDeg: number }[],
  ): void => {
    let next = 0;
    bands.forEach((band, i) => {
      if (band.minDeg > next)
        errors.push({ file, message: `${path}: gap ${next}–${band.minDeg - 1}°` });
      if (band.minDeg < next)
        errors.push({ file, message: `${path}.${i}: overlaps the band before` });
      if (band.maxDeg < band.minDeg)
        errors.push({ file, message: `${path}.${i}: maxDeg < minDeg` });
      next = Math.max(next, band.maxDeg + 1);
    });
    if (next <= 90) errors.push({ file, message: `${path}: gap ${next}–90°` });
  };
  const checkRefs = (file: string, where: string, text: string) => {
    for (const ref of sourceRefs(text)) {
      usedSources.add(ref);
      if (!sourceIds.has(ref))
        errors.push({ file, message: `${where}: cites unknown source [^${ref}]` });
    }
  };
  const checkSourceId = (file: string, where: string, ref: string) => {
    usedSources.add(ref);
    if (!sourceIds.has(ref)) errors.push({ file, message: `${where}: unknown source "${ref}"` });
  };
  const checkTerm = (file: string, where: string, termId: string) => {
    if (!termIds.has(termId)) errors.push({ file, message: `${where}: unknown term "${termId}"` });
  };

  const seenSource = new Set<string>();
  for (const s of content.sources) {
    if (seenSource.has(s.id))
      errors.push({ file: 'sources.json', message: `duplicate id ${s.id}` });
    seenSource.add(s.id);
  }

  for (const term of content.terms) {
    const file = `terms/${term.id}.json`;
    checkRefs(file, 'short', term.short);
    checkRefs(file, 'body', term.body);
    for (const rel of term.related) {
      checkTerm(file, 'related', rel);
      if (rel === term.id) errors.push({ file, message: 'related: term references itself' });
    }
    for (const [slug, link] of Object.entries(term.injuries)) {
      if (!slugs.has(slug)) errors.push({ file, message: `injuries: unknown injury "${slug}"` });
      checkRefs(file, `injuries.${slug}.role`, link.role);
      if (link.scene?.structure)
        checkTerm(file, `injuries.${slug}.scene.structure`, link.scene.structure);
    }
    const cited =
      sourceRefs(term.body).length +
      sourceRefs(term.short).length +
      Object.values(term.injuries).reduce((n, l) => n + sourceRefs(l.role).length, 0);
    if (cited === 0 && term.category !== 'bone')
      warnings.push({ file, message: 'makes claims without citing any source' });
  }

  /** The rules for the files only a full page has. */
  const checkFullPage = (
    { injury, rehab, myths, sections }: FullInjuryBundle,
    dir: string,
    checkClaims: (claims: [where: string, text: string][]) => void,
  ): void => {
    for (const ref of injury.summarySources)
      checkSourceId(`${dir}/injury.json`, 'summarySources', ref);
    for (const t of injury.featuredTerms) checkTerm(`${dir}/injury.json`, 'featuredTerms', t);
    for (const t of injury.featuredTerms) {
      const term = content.terms.find((x) => x.id === t);
      if (term && !(injury.slug in term.injuries))
        errors.push({
          file: `${dir}/injury.json`,
          message: `featuredTerms: term "${t}" has no role for this injury`,
        });
    }

    checkSourceId(`${dir}/rehab.json`, 'painRule.source', rehab.painRule.source);
    for (const phase of rehab.phases) {
      for (const text of [phase.goal, phase.gate, ...phase.do, ...phase.avoid])
        checkRefs(`${dir}/rehab.json`, phase.id, text);
    }
    for (const myth of myths) {
      checkRefs(`${dir}/myths.json`, myth.id, myth.fact);
      if (sourceRefs(myth.fact).length === 0)
        errors.push({
          file: `${dir}/myths.json`,
          message: `${myth.id}: a "fact" must cite a source`,
        });
    }

    checkClaims(sectionClaims(sections));
    for (const t of sections.tests.items)
      if (t.scene) checkTerm(`${dir}/sections.json`, `tests.${t.id}.scene.term`, t.scene.term);
  };

  for (const bundle of content.injuries) {
    const dir = `injuries/${bundle.injury.slug}`;
    const checkClaims = (claims: [where: string, text: string][]) => {
      for (const [where, text] of claims) {
        checkRefs(`${dir}/sections.json`, where, text);
        if (sourceRefs(text).length === 0)
          errors.push({ file: `${dir}/sections.json`, message: `${where}: must cite a source` });
      }
    };
    if (bundle.injury.review)
      errors.push({
        file: `${dir}/injury.json`,
        message: '"review" must stay null: the site never claims a professional review (ADR 0019)',
      });
    bundle.sections.symptoms.differential.forEach(({ readMore }, i) => {
      if (readMore?.url.startsWith('/') && !slugs.has(readMore.url.slice(1)))
        errors.push({
          file: `${dir}/sections.json`,
          message: `symptoms.differential.${i}.readMore.url: no page "${readMore.url}"`,
        });
    });
    if (bundle.rehab) checkFullPage(bundle, dir, checkClaims);
    else checkClaims(shortSectionClaims(bundle.sections));
    const { simulation, tour } = bundle;
    // A narration never comes without a simulation (parse.ts).
    if (!simulation) continue;

    const lineIds = new Set<string>();
    const parts = MODEL_PARTS[simulation.model];
    const checkShown = (where: string, name: string) => {
      if (!parts.includes(name) && !termIds.has(name))
        errors.push({
          file: `${dir}/tour.json`,
          message: `${where}: unknown term or model part "${name}"`,
        });
    };
    // A model has one driver: a narration cannot move what the model does not have (ADR 0021).
    const foreign: readonly string[] =
      'gait' in simulation ? ['way', 'moment', 'play'] : ['kneeAngle', 'hipDrop', 'showTension'];
    const checkDriver = (where: string, name: string) => {
      if (foreign.includes(name))
        errors.push({
          file: `${dir}/tour.json`,
          message: `${where}: this model has no "${name}"`,
        });
    };
    for (const step of tour?.steps ?? []) {
      if (step.enter.highlight) checkShown(`${step.id}.enter.highlight`, step.enter.highlight);
      for (const key of Object.keys(step.enter)) checkDriver(`${step.id}.enter`, key);
      const checkMode = (where: string, mode: typeof step.enter.mode) => {
        if (mode && !('gait' in simulation && (mode === 'manual' || simulation.gait[mode])))
          errors.push({
            file: `${dir}/tour.json`,
            message: `${where}: "${mode}" is not a run mode of this injury`,
          });
      };
      checkMode(`${step.id}.enter.mode`, step.enter.mode);
      for (const line of step.lines) {
        if (lineIds.has(line.id))
          errors.push({ file: `${dir}/tour.json`, message: `duplicate line id ${line.id}` });
        lineIds.add(line.id);
        for (const action of line.actions ?? []) {
          if (action.type === 'highlight') checkShown(line.id, action.structure);
          checkDriver(line.id, action.type === 'tween' ? action.param : action.type);
          if (action.type === 'mode') checkMode(`${line.id}.actions`, action.mode);
        }
      }
    }

    for (const ref of simulation.sources) checkSourceId(`${dir}/simulation.json`, 'sources', ref);
    const simFile = `${dir}/simulation.json`;
    if (simulation.model === 'itb-compression') {
      const zone = simulation.impingementZone;
      if (zone.minDeg >= zone.maxDeg)
        errors.push({ file: simFile, message: 'impingementZone: min must be < max' });
      if (simulation.compression.baseline + simulation.compression.hipDropGain > 1 + 1e-9)
        errors.push({
          file: simFile,
          message: 'compression: baseline + hipDropGain must be <= 1',
        });
    }
    if (simulation.model === 'pf-compression') {
      // Each band compares the squat with knee extension at the same angle, and cites it.
      simulation.comparison.forEach((band, i) => {
        checkSourceId(simFile, `comparison.${i}.source`, band.source);
      });
      checkTiles(simFile, 'comparison', simulation.comparison);
    }
    if (simulation.model === 'achilles-pull') {
      const { note, ways, moments, why } = simulation;
      const texts: [where: string, text: string, mustCite: boolean][] = [
        ['note', note, true],
        ...Object.entries(ways).map(([k, w]): [string, string, boolean] => [
          `ways.${k}.text`,
          w.text,
          true,
        ]),
        ...Object.entries(moments).map(([k, m]): [string, string, boolean] => [
          `moments.${k}.text`,
          m.text,
          false,
        ]),
        ['why.text', why.text, true],
      ];
      for (const [where, text, mustCite] of texts) {
        checkRefs(simFile, where, text);
        if (mustCite && sourceRefs(text).length === 0)
          errors.push({ file: simFile, message: `${where}: must cite a source` });
      }
      continue;
    }
    for (const [mode, curve] of Object.entries(simulation.gait)) {
      checkRefs(`${dir}/simulation.json`, `gait.${mode}.explanation`, curve.explanation);
      if (sourceRefs(curve.explanation).length === 0)
        errors.push({
          file: `${dir}/simulation.json`,
          message: `gait.${mode}.explanation: must cite a source`,
        });
      const kf = curve.keyframes;
      const first = kf[0];
      const last = kf[kf.length - 1];
      if (first?.phase !== 0 || last?.phase !== 1)
        errors.push({
          file: `${dir}/simulation.json`,
          message: `gait.${mode}: keyframes must start at phase 0 and end at phase 1`,
        });
      else if (first.deg !== last.deg)
        errors.push({
          file: `${dir}/simulation.json`,
          message: `gait.${mode}: stride must loop (first deg = last deg)`,
        });
      for (let i = 1; i < kf.length; i++) {
        if ((kf[i]?.phase ?? 0) <= (kf[i - 1]?.phase ?? 0))
          errors.push({
            file: `${dir}/simulation.json`,
            message: `gait.${mode}: phases must increase`,
          });
      }
    }
    if (simulation.insight) {
      const { bands } = simulation.insight;
      bands.forEach((band, i) => {
        checkRefs(simFile, `insight.bands.${i}.text`, band.text);
      });
      checkTiles(simFile, 'insight.bands', bands);
    }
    if (simulation.model === 'itb-compression' && simulation.insight) {
      const { hipDrop } = simulation.insight;
      checkRefs(simFile, 'insight.hipDrop.text', hipDrop.text);
      if (sourceRefs(hipDrop.text).length === 0)
        errors.push({ file: simFile, message: 'insight.hipDrop.text: must cite a source' });
      if (hipDrop.minDeg > simulation.compression.hipDropMaxDeg)
        errors.push({
          file: simFile,
          message: 'insight.hipDrop.minDeg: above the hip slider maximum',
        });
    }
  }

  for (const s of content.sources) {
    if (!usedSources.has(s.id))
      warnings.push({ file: 'sources.json', message: `${s.id} is never cited` });
  }

  // Warn first; a later PR makes a missing note an error (ADR 0012, item 5).
  const noted = new Set(content.evidence.map((n) => n.source));
  for (const n of content.evidence) {
    if (!sourceIds.has(n.source))
      errors.push({
        file: `evidence/${n.source}.json`,
        message: `note for unknown source "${n.source}"`,
      });
  }
  for (const s of content.sources) {
    if (!noted.has(s.id))
      warnings.push({ file: 'sources.json', message: `${s.id} has no evidence note` });
  }

  // On a published page, a safety-critical claim cites only sources whose evidence
  // note the maintainer has checked (ADR 0019). Anything else is a warning.
  const checked = new Set(content.evidence.filter((n) => n.checked).map((n) => n.source));
  for (const bundle of content.injuries) {
    const { slug, status } = bundle.injury;
    const termRoles = content.terms.flatMap((t) => {
      const link = t.injuries[slug];
      return link ? [[`terms/${t.id}.json injuries.${slug}.role`, link.role] as const] : [];
    });
    const found = [
      ...injuryCitations(bundle),
      ...termRoles.flatMap(([w, text]) => sourceRefs(text).map((r) => [w, r] as const)),
    ];
    const firstAt = new Map<string, { where: string; count: number; critical: boolean }>();
    for (const [where, ref] of found) {
      const critical = SAFETY_CRITICAL.test(where);
      const seen = firstAt.get(ref);
      if (!seen) firstAt.set(ref, { where, count: 1, critical });
      else {
        seen.count++;
        // Name the place that matters most: the first safety-critical one, if any.
        if (critical && !seen.critical) Object.assign(seen, { where, critical });
      }
    }
    for (const [ref, { where, count, critical }] of firstAt) {
      if (checked.has(ref)) continue;
      const times = count === 1 ? 'once' : `${count} times`;
      const issue = {
        file: `injuries/${slug}`,
        message: `cites ${ref} (${times}, first at ${where}), which has no checked evidence note`,
      };
      if (status === 'published' && critical) errors.push(issue);
      else warnings.push(issue);
    }
  }
  return { errors, warnings };
}

/**
 * Where a mistake can hurt someone: red flags, when to see someone, and rehab (ADR 0019).
 * `care`, what to do and avoid, is the rehab of a short page.
 */
const SAFETY_CRITICAL = /^(rehab\.json |sections\.json (symptoms\.(redFlags|seeExpert)|care)\b)/;

const SOURCE_FIELD = /^(source|sources|summarySources)$/;

/**
 * Every source an injury's own files cite, as [where, source id]: [^rN] in any
 * string, and the ids in source fields. Walks the whole bundle, so a field added
 * later is covered without changing this function.
 */
export function injuryCitations(bundle: Content['injuries'][number]): [string, string][] {
  const out: [string, string][] = [];
  const files = {
    'injury.json': bundle.injury,
    'rehab.json': bundle.rehab,
    'myths.json': bundle.myths,
    'tour.json': bundle.tour,
    'simulation.json': bundle.simulation,
    'sections.json': bundle.sections,
  };
  const walk = (file: string, path: string, value: unknown, key: string): void => {
    if (typeof value === 'string') {
      const where = `${file} ${path}`;
      if (SOURCE_FIELD.test(key) && /^r\d+$/.test(value)) out.push([where, value]);
      for (const ref of sourceRefs(value)) out.push([where, ref]);
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => {
        walk(file, path ? `${path}.${i}` : String(i), v, key);
      });
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(file, path ? `${path}.${k}` : k, v, k);
    }
  };
  for (const [file, value] of Object.entries(files)) walk(file, '', value, '');
  return out;
}

/** sha256 of a tour line's text, UTF-8 with no normalisation, as tools/narration computes it. */
export function textSha256(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

/**
 * Recorded narration must match the tour (ADR 0014, decision 3): every voice in the manifest
 * has an up-to-date file for every line, and no file or entry is left for a line that is gone.
 * `files` are paths relative to the manifest, like "ngoc-huyen/s1-l1.ogg".
 */
export function validateNarration(
  tour: Tour,
  manifest: NarrationManifest,
  files: string[],
  file: string,
): Issue[] {
  const issues: Issue[] = [];
  const say = (voice: string, line: string, problem: string) =>
    issues.push({ file, message: `${voice}/${line}: ${problem}` });
  const lines = tour.steps.flatMap((s) => s.lines);
  const lineIds = new Set(lines.map((l) => l.id));
  const filesOf = new Map<string, Set<string>>();
  for (const f of files) {
    const [voice = '', name = ''] = f.split('/');
    const set = filesOf.get(voice) ?? new Set<string>();
    set.add(name.replace(/\.ogg$/, ''));
    filesOf.set(voice, set);
  }

  for (const [voice, { lines: recorded }] of Object.entries(manifest.voices)) {
    const have = filesOf.get(voice) ?? new Set<string>();
    for (const line of lines) {
      const entry = recorded[line.id];
      if (!entry) say(voice, line.id, 'not in the manifest');
      else if (!have.has(line.id)) say(voice, line.id, 'no audio file');
      else if (entry.textSha256 !== textSha256(line.text))
        say(voice, line.id, 'text changed since its audio was generated');
    }
    const extra = new Set([...Object.keys(recorded), ...have].filter((l) => !lineIds.has(l)));
    for (const line of [...extra].sort()) say(voice, line, 'no such line in tour.json');
  }
  for (const [voice, names] of [...filesOf].sort(([a], [b]) => a.localeCompare(b))) {
    if (voice in manifest.voices) continue;
    for (const line of [...names].sort()) say(voice, line, 'voice is not in the manifest');
  }
  return issues;
}
