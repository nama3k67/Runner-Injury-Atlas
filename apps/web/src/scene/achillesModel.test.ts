import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import meta from '../../public/anatomy/achilles-right.meta.json';

// The lower leg for the Achilles simulation (#250), written by tools/anatomy-pipeline/achilles.py.
// In the three.js frame: y is up, anterior is -z, lateral is +x, the origin is the ankle pivot.

interface GltfJson {
  nodes: { name?: string; mesh?: number; matrix?: number[]; translation?: number[] }[];
  meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  accessors: { min?: number[]; max?: number[] }[];
}

/** The JSON chunk of a GLB: a 12-byte header, then the chunk's length, type and text. */
function glbJson(file: string): GltfJson {
  const buf = readFileSync(new URL(`../../public/anatomy/${file}`, import.meta.url));
  return JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12))) as GltfJson;
}

const v = (p: readonly number[] | undefined) => ({
  x: p?.[0] ?? NaN,
  y: p?.[1] ?? NaN,
  z: p?.[2] ?? NaN,
});
const bounds = (part: keyof typeof meta.bounds) => {
  const [min, max] = meta.bounds[part];
  return { min: v(min), max: v(max) };
};

const TOES = ['pp', 'mp', 'dp'].flatMap((row) =>
  // The big toe has no middle bone.
  (row === 'mp' ? [2, 3, 4, 5] : [1, 2, 3, 4, 5]).map((toe) => `${row}${toe}`),
);

describe('achilles-right.glb', () => {
  const gltf = glbJson('achilles-right.glb');
  const meshNodes = gltf.nodes.filter((n) => n.mesh !== undefined);

  it('has one named node for each part of the metadata', () => {
    expect(meshNodes.map((n) => n.name).sort()).toEqual(Object.keys(meta.parts).sort());
  });

  it('has every toe bone on its own, so the toes can bend', () => {
    expect(TOES).toHaveLength(14);
    for (const toe of TOES) expect(meta.parts).toHaveProperty(toe, 'bone');
  });

  it('puts each part where the metadata says, with no transform on the node', () => {
    for (const node of meshNodes) {
      expect(node.matrix ?? node.translation, node.name).toBeUndefined();
      const position = gltf.meshes[node.mesh ?? -1]?.primitives[0]?.attributes.POSITION ?? -1;
      const [min, max] = meta.bounds[node.name as keyof typeof meta.bounds];
      gltf.accessors[position]?.min?.forEach((n, i) => {
        expect(n, `${node.name} min ${i}`).toBeCloseTo(min?.[i] ?? NaN, 1);
      });
      gltf.accessors[position]?.max?.forEach((n, i) => {
        expect(n, `${node.name} max ${i}`).toBeCloseTo(max?.[i] ?? NaN, 1);
      });
    }
  });
});

describe('Achilles landmarks', () => {
  const heel = v(meta.tendonHeel);
  const calf = v(meta.tendonCalf);

  it('runs the tendon up the back, from the heel bone to the calf', () => {
    const calcaneus = bounds('calcaneus');
    expect(heel.y).toBeGreaterThan(calcaneus.min.y);
    expect(heel.y).toBeLessThan(calcaneus.max.y);
    expect(heel.z).toBeCloseTo(calcaneus.max.z, 0);
    expect(calf.y - heel.y).toBeGreaterThan(12);
    expect(calf.y).toBeGreaterThan(bounds('gastrocMedial').min.y);
    // Behind the ankle axis: this is what lets it lift the heel.
    expect(heel.z).toBeGreaterThan(2);
    expect(calf.z).toBeGreaterThan(0);
  });

  it('puts the ankle axis through both ankle bumps, lower on the outer side', () => {
    const axis = v(meta.ankleAxis);
    expect(Math.hypot(axis.x, axis.y, axis.z)).toBeCloseTo(1, 3);
    expect(axis.x).toBeGreaterThan(0.8);
    expect(axis.y).toBeLessThan(0);
    expect(bounds('talus').min.y).toBeLessThan(0);
    expect(bounds('talus').max.y).toBeGreaterThan(0);
  });

  it('gives each toe its own joint at the ball of the foot, on one shared axis', () => {
    const axis = v(meta.toeAxis);
    expect(Math.hypot(axis.x, axis.y, axis.z)).toBeCloseTo(1, 3);
    expect(axis.x).toBeGreaterThan(0.8);
    expect(meta.toeJoints).toHaveLength(5);
    // The five joints lie on an arc: one pivot for all of them would pull the middle toes off the foot.
    for (const [i, toe] of ([1, 2, 3, 4, 5] as const).entries()) {
      const joint = v(meta.toeJoints[i]);
      const behind = bounds(`mt${toe}`);
      const front = bounds(`pp${toe}`);
      expect(joint.x, `toe ${toe}`).toBeGreaterThan(behind.min.x);
      expect(joint.x, `toe ${toe}`).toBeLessThan(behind.max.x);
      expect(Math.abs(joint.z - front.max.z), `toe ${toe}`).toBeLessThan(1);
      expect(joint.z, `toe ${toe}`).toBeLessThan(-8);
    }
  });
});
