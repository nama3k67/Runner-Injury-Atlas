import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import meta from '../../public/anatomy/leg-right.meta.json';
import { buildItbsRig, CAMERA_PRESETS, cameraPose } from './itbsRig';
import { buildPfRig, PF_CAMERAS, PF_LANDMARKS, PF_PARTS } from './pfRig';

const [px = 0, py = 0, pz = 0] = meta.pivot;
const [bx = 0, by = 0, bz = 0] = meta.patellaBase;

// Stand-in for the GLB: bones, one quadriceps part, a patella box and an ITBS-only part.
function fakeGltf(): THREE.Group {
  const scene = new THREE.Group();
  const parts: [string, THREE.BufferGeometry][] = [
    ['femur', new THREE.BoxGeometry(2, 20, 2).translate(px, py + 10, pz)],
    ['tibia', new THREE.BoxGeometry(2, 20, 2).translate(px, py - 10, pz)],
    ['patella', new THREE.BoxGeometry(3, 4, 1.5).translate(bx, by - 1.8, bz + 0.6)],
    ['vm', new THREE.BoxGeometry(2, 10, 2).translate(px - 2, py + 6, pz - 2)],
    ['itb', new THREE.BoxGeometry(0.5, 10, 2).translate(px + 4, py + 6, pz)],
  ];
  for (const [name, geo] of parts) {
    const mesh = new THREE.Mesh(geo);
    mesh.name = name;
    scene.add(mesh);
  }
  return scene;
}

const world = (o: THREE.Object3D | undefined) =>
  o ? o.getWorldPosition(new THREE.Vector3()) : null;
const centre = (o: THREE.Object3D | undefined) => {
  if (!o) return new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
};

describe('patellofemoral rig', () => {
  it('shows the quadriceps and bones, not the ITBS parts', () => {
    const rig = buildPfRig(fakeGltf(), () => 0);
    expect(rig.root.getObjectByName('vm')).toBeDefined();
    expect(rig.root.getObjectByName('itb')).toBeUndefined();
    expect(PF_PARTS.has('itb')).toBe(false);
    rig.dispose();
  });

  it('stands on the whole leg, all four quadriceps parts solid and hip muscles as context', () => {
    const gltf = fakeGltf();
    for (const name of ['pelvisR', 'gmax', 'vl']) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(px, py + 30, pz));
      mesh.name = name;
      gltf.add(mesh);
    }
    const rig = buildPfRig(gltf, () => 0);
    const material = (name: string) => {
      const o = rig.root.getObjectByName(name);
      return o instanceof THREE.Mesh ? (o.material as THREE.MeshStandardMaterial) : undefined;
    };
    expect(rig.root.getObjectByName('pelvisR')).toBeDefined();
    expect(material('vm')?.transparent).toBe(false);
    expect(material('vl')?.transparent).toBe(false);
    expect(material('gmax')?.transparent).toBe(true);
    rig.dispose();
  });

  it('moves the patella down and back as the knee bends, less than the tibia turns', () => {
    const rig = buildPfRig(fakeGltf(), () => 0);
    rig.update(0, 0);
    const straight = centre(rig.root.getObjectByName('patella'));
    rig.update(60, 0);
    const bent = centre(rig.root.getObjectByName('patella'));
    expect(bent.y).toBeLessThan(straight.y);
    expect(bent.z).toBeGreaterThan(straight.z);
    rig.dispose();
  });

  it('moves the patella exactly as the ITBS scene does: one knee in every scene', () => {
    const params = {
      peakDeg: 25,
      widthDeg: 7.5,
      baseline: 0.55,
      hipDropGain: 0.45,
      hipDropMaxDeg: 10,
    };
    const pf = buildPfRig(fakeGltf(), () => 0);
    const itbs = buildItbsRig(fakeGltf(), params);
    for (const knee of [0, 30, 60, 90]) {
      pf.update(knee, 0);
      itbs.update(knee, 0);
      const a = centre(pf.root.getObjectByName('patella'));
      const b = centre(itbs.root.getObjectByName('patella'));
      expect(a.distanceTo(b), `${knee}°`).toBeLessThan(1e-6);
    }
    pf.dispose();
    itbs.dispose();
  });

  it('keeps the patellar tendon from the patella apex to the tibial tuberosity', () => {
    const rig = buildPfRig(fakeGltf(), () => 0);
    rig.update(0, 0);
    const tendon = rig.root.getObjectByName('patellar-tendon');
    expect(world(tendon)?.distanceTo(PF_LANDMARKS.patellaApex)).toBeLessThan(1e-6);
    expect(tendon?.scale.y).toBeCloseTo(
      PF_LANDMARKS.patellaApex.distanceTo(PF_LANDMARKS.tibialTuberosity),
    );
    rig.update(90, 0);
    expect(tendon?.scale.y).toBeGreaterThan(0);
    rig.dispose();
  });

  it('makes the contact behind the patella stronger as the load rises', () => {
    let l = 0;
    const rig = buildPfRig(fakeGltf(), () => l);
    const contact = rig.root.getObjectByName('pf-contact') as THREE.Mesh;
    const opacity = () => (contact.material as THREE.MeshStandardMaterial).opacity;
    rig.update(30, 0);
    const low = opacity();
    l = 1;
    rig.update(30, 0);
    expect(opacity()).toBeGreaterThan(low);
    rig.dispose();
  });

  it('draws the patella as at zero load when the load is not shown (#160)', () => {
    const tint = (load: number, loadShown?: boolean) => {
      const rig = buildPfRig(fakeGltf(), () => load);
      rig.update(70, 0, false, loadShown);
      const patella = rig.root.getObjectByName('patella') as THREE.Mesh;
      const contact = rig.root.getObjectByName('pf-contact') as THREE.Mesh;
      const out = {
        colour: (patella.material as THREE.MeshStandardMaterial).color.getHex(),
        opacity: (contact.material as THREE.MeshStandardMaterial).opacity,
      };
      rig.dispose();
      return out;
    };
    expect(tint(0.85, false)).toEqual(tint(0));
    expect(tint(0.85)).not.toEqual(tint(0));
  });

  it('labels the patella, the quadriceps and the two drawn tendons, each hidden with its layer', () => {
    const rig = buildPfRig(fakeGltf(), () => 0);
    expect(rig.labelAnchors.map((a) => a.id).sort()).toEqual(
      ['patella', 'patellarTendon', 'quadTendon', 'rf', 'vl'].sort(),
    );
    const shown = (id: string) => {
      let o: THREE.Object3D | null = rig.labelAnchors.find((a) => a.id === id)?.object ?? null;
      for (; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    rig.showLayers({ bone: true, muscle: false, itb: true, fat: true });
    expect([shown('patella'), shown('rf'), shown('patellarTendon')]).toEqual([true, false, false]);
    rig.dispose();
  });

  it('carries the patella label with the patella as the knee bends', () => {
    const rig = buildPfRig(fakeGltf(), () => 0);
    const label = rig.labelAnchors.find((a) => a.id === 'patella')?.object;
    const at = (knee: number) => {
      rig.update(knee, 0);
      rig.root.updateMatrixWorld(true);
      return label?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
    };
    const straight = at(0);
    expect(at(80).distanceTo(straight)).toBeGreaterThan(1);
    rig.dispose();
  });
});

describe('PF_CAMERAS', () => {
  it('centres the knee close-up on the patella, seen from in front', () => {
    const mid = PF_LANDMARKS.patellaBase.clone().lerp(PF_LANDMARKS.patellaApex, 0.5);
    const offCentreDeg = (presets?: typeof CAMERA_PRESETS) => {
      const { position, target } = cameraPose('knee', 30, 1.3, presets);
      const look = target.clone().sub(position);
      return THREE.MathUtils.radToDeg(look.angleTo(mid.clone().sub(position)));
    };
    const { position } = cameraPose('knee', 30, 1.3, { ...CAMERA_PRESETS, ...PF_CAMERAS });
    expect(offCentreDeg({ ...CAMERA_PRESETS, ...PF_CAMERAS })).toBeLessThan(4);
    expect(position.z).toBeLessThan(mid.z);
    // The ITBS close-up aims elsewhere, so the override is what moves it.
    expect(offCentreDeg()).toBeGreaterThan(4);
  });
});
