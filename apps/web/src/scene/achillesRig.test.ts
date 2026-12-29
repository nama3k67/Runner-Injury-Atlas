import { readFileSync } from 'node:fs';
import { MODEL_PARTS } from '@atlas/content-schema';
import { CONTACT_WAYS, type ContactWay, contactPull } from '@atlas/sim';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import meta from '../../public/anatomy/achilles-right.meta.json';
import type { ContactRig } from '../models/types';
import { ACHILLES_GROUND_Y, buildAchillesRig, tendonColour } from './achillesRig';
import { LABELS } from './labels';

const PEAK: Readonly<Record<ContactWay, number>> = { walk: 44, slow: 80.4, fast: 98.7 };
const load = (moment: number, way: ContactWay) =>
  contactPull(moment, { peakAt: way === 'walk' ? 0.7 : 0.6, peak: PEAK[way] }) / PEAK.fast;

const MOMENTS = [0, 0.3, 0.6, 1];
const STATES = CONTACT_WAYS.flatMap((way) => MOMENTS.map((moment) => ({ way, moment })));

let scene: THREE.Group;
let rig: ContactRig;
beforeAll(async () => {
  // The real model: the file the page downloads.
  const file = readFileSync(new URL('../../public/anatomy/achilles-right.glb', import.meta.url));
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  scene = (await new GLTFLoader().parseAsync(bytes, '')).scene;
  rig = buildAchillesRig(scene, load);
  return () => rig.dispose();
});

const part = (name: string): THREE.Mesh => {
  const o = rig.root.getObjectByName(name);
  if (!(o instanceof THREE.Mesh)) throw new Error(`no mesh ${name}`);
  return o;
};
/** Vertices of a part as drawn now, chosen by their rest position. Every `step`th one. */
function drawn(name: string, keep: (rest: THREE.Vector3) => boolean, step = 1): THREE.Vector3[] {
  const mesh = part(name);
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i += step) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    if (keep(v)) out.push(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  }
  return out;
}
/** Gap from each point of `a` to its nearest point of `b`. */
const gaps = (a: THREE.Vector3[], b: THREE.Vector3[]) =>
  a.map((p) => Math.min(...b.map((q) => p.distanceTo(q))));
const largestChange = (now: number[], rest: number[]) =>
  Math.max(...now.map((g, i) => Math.abs(g - (rest[i] ?? NaN))));

const heelEnd = () => drawn('achilles', (v) => v.y < (meta.tendonHeel[1] ?? 0) + 0.5, 3);
const heelBone = () => drawn('calcaneus', (v) => v.z > 2);
const calfEnd = () => drawn('achilles', (v) => v.y > 13, 3);
const calf = () => [
  ...drawn('gastrocMedial', (v) => v.y < 20),
  ...drawn('gastrocLateral', (v) => v.y < 20),
  ...drawn('soleus', (v) => v.y > 9 && v.y < 20),
];

describe('Achilles rig on the real model', () => {
  it.each(STATES)('$way at $moment: the tendon stays on the heel bone and the calf', (s) => {
    // Rest, every vertex where the file has it: in "slow" the foot is flat at 0.16, but the shank leans.
    const file = (name: string, keep: (v: THREE.Vector3) => boolean, step = 1) => {
      const pos = (scene.getObjectByName(name) as THREE.Mesh).geometry.getAttribute('position');
      return Array.from({ length: Math.ceil(pos.count / step) }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(pos, i * step),
      ).filter(keep);
    };
    const restHeel = gaps(
      file('achilles', (v) => v.y < (meta.tendonHeel[1] ?? 0) + 0.5, 3),
      file('calcaneus', (v) => v.z > 2),
    );
    const restCalf = gaps(
      file('achilles', (v) => v.y > 13, 3),
      [
        ...file('gastrocMedial', (v) => v.y < 20),
        ...file('gastrocLateral', (v) => v.y < 20),
        ...file('soleus', (v) => v.y > 9 && v.y < 20),
      ],
    );
    expect(restHeel.length).toBeGreaterThan(20);
    expect(restCalf.length).toBeGreaterThan(20);

    rig.update(s.moment, s.way);
    expect(largestChange(gaps(heelEnd(), heelBone()), restHeel)).toBeLessThan(0.05);
    expect(largestChange(gaps(calfEnd(), calf()), restCalf)).toBeLessThan(0.1);
  });

  it('stretches the tendon between the heel and the calf as the body moves over the foot', () => {
    const length = (moment: number) => {
      rig.update(moment, 'slow');
      const mean = (points: THREE.Vector3[]) =>
        points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
      return mean(heelEnd()).distanceTo(mean(calfEnd()));
    };
    expect(length(0.5)).toBeGreaterThan(length(0) + 0.5);
    expect(length(0.5)).toBeGreaterThan(length(1) + 0.5);
  });

  it.each(STATES)(
    '$way at $moment: some of the foot is on the ground and none is under it',
    (s) => {
      rig.update(s.moment, s.way);
      const bottoms = Object.entries(meta.parts)
        .filter(([, group]) => group === 'bone')
        .map(([name]) => Math.min(...drawn(name, () => true).map((v) => v.y)));
      const lowest = Math.min(...bottoms);
      expect(lowest).toBeGreaterThan(ACHILLES_GROUND_Y);
      expect(lowest).toBeLessThan(ACHILLES_GROUND_Y + 1);
    },
  );

  it('lifts the heel at push-off while the toes stay flat where they were', () => {
    const bottom = (name: string) => Math.min(...drawn(name, () => true).map((v) => v.y));
    rig.update(0.16, 'slow');
    const heel = bottom('calcaneus');
    const toes = [1, 2, 3, 4, 5].map((n) => bottom(`dp${n}`));
    rig.update(1, 'slow');
    expect(bottom('calcaneus')).toBeGreaterThan(heel + 6);
    for (const [i, y] of toes.entries())
      expect(Math.abs(bottom(`dp${i + 1}`) - y), `toe ${i + 1}`).toBeLessThan(0.4);
  });

  it('colours the tendon by the pull, strongest when running fast', () => {
    const colour = (moment: number, way: ContactWay) => {
      rig.update(moment, way);
      return (part('achilles').material as THREE.MeshStandardMaterial).color.getHex();
    };
    for (const way of CONTACT_WAYS) {
      expect(colour(0, way)).toBe(tendonColour(0).getHex());
      expect(colour(1, way)).toBe(tendonColour(0).getHex());
    }
    expect(colour(0.6, 'fast')).toBe(tendonColour(1).getHex());
    expect(colour(0.6, 'slow')).not.toBe(colour(0.6, 'fast'));
    expect(colour(0.7, 'walk')).not.toBe(colour(0.6, 'slow'));
  });

  it('anchors the four labels, each near the part it names, in every pose', () => {
    expect(rig.labelAnchors.map((a) => LABELS[a.id]?.text)).toEqual([
      'Bắp chân',
      'Gân Achilles',
      'Chỗ hay đau',
      'Xương gót',
    ]);
    const near = {
      calf: 'gastrocLateral',
      achilles: 'achilles',
      soreSpot: 'achilles',
      heelBone: 'calcaneus',
    };
    for (const { way, moment } of STATES) {
      rig.update(moment, way);
      for (const { id, object } of rig.labelAnchors) {
        const at = object.getWorldPosition(new THREE.Vector3());
        const surface = drawn(near[id as keyof typeof near], () => true, 2);
        expect(
          Math.min(...surface.map((v) => v.distanceTo(at))),
          `${id} ${way} ${moment}`,
        ).toBeLessThan(4);
      }
    }
  });

  it('keeps the amber dot on the tendon and enlarges it when it is pointed at', () => {
    const dot = part('sore-spot');
    for (const { way, moment } of STATES) {
      rig.update(moment, way);
      const at = dot.getWorldPosition(new THREE.Vector3());
      const skin = drawn('achilles', () => true);
      expect(Math.min(...skin.map((v) => v.distanceTo(at)))).toBeLessThan(0.05);
    }
    rig.highlight('soreSpot', 0);
    expect(dot.scale.x).toBeGreaterThan(1.4);
    rig.highlight(null, 0);
    expect(dot.scale.x).toBe(1);
  });

  it('has a label and a highlight for every part a narration can point at', () => {
    const glow = () => {
      const lit: string[] = [];
      rig.root.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (m instanceof THREE.MeshStandardMaterial) lit.push(m.emissive.getHexString());
      });
      return `${lit} ${part('sore-spot').scale.x}`;
    };
    rig.highlight(null, 0);
    const rest = glow();
    for (const name of MODEL_PARTS['achilles-pull']) {
      expect(rig.labelAnchors.map((a) => a.id)).toContain(name);
      rig.highlight(name, 0);
      expect(glow(), name).not.toBe(rest);
    }
    rig.highlight(null, 0);
    expect(glow()).toBe(rest);
  });

  it('opens nothing on a click: no part has a dictionary term yet (ADR 0021)', () => {
    rig.update(0.3, 'slow');
    const ray = new THREE.Raycaster(new THREE.Vector3(40, 10, 3.4), new THREE.Vector3(-1, 0, 0));
    expect(rig.pick(ray)).toBeNull();
  });

  it('hides the calf, the tendon and the dot with the muscle layer, and leaves the bones', () => {
    rig.showLayers({ bone: true, muscle: false, itb: true, fat: true });
    expect(part('soleus').visible).toBe(false);
    expect(part('sore-spot').visible).toBe(false);
    expect(part('calcaneus').visible).toBe(true);
    rig.showLayers({ bone: true, muscle: true, itb: true, fat: true });
    expect(part('soleus').visible).toBe(true);
  });
});

describe('tendonColour', () => {
  it('goes from cream through amber to orange-red', () => {
    const [cream, amber, red] = [0, 0.5, 1].map((l) => tendonColour(l));
    expect(cream?.b).toBeGreaterThan(0.35);
    expect(amber?.b).toBeLessThan(0.1);
    expect(amber?.g).toBeGreaterThan(0.35);
    expect(red?.g).toBeLessThan(0.15);
    expect(red?.r).toBeGreaterThan(0.85);
  });
});
