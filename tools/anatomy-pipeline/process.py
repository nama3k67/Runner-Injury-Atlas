"""Convert selected BodyParts3D STL meshes into one web-ready GLB + metadata.
Coordinate change: BP3D (mm, Z up, right side = -X, anterior = -Y)
 -> three.js (cm, Y up): x = -X/10 (lateral of right leg = +x), y = Z/10, z = Y/10 (anterior = -z)
 This map has det=+1 (proper rotation), so the right leg stays a right leg.
Origin is then moved to the knee flexion pivot.
"""
import json, numpy as np, trimesh, fast_simplification as fs
SRC = 'repo/assets/BodyParts3D_data/stl/'
PARTS = {  # key: (FMA id, target faces, group)
  'pelvisR': (16586, 9000, 'bone'), 'pelvisL': (16587, 6000, 'bone'), 'sacrum': (16202, 7000, 'bone'),
  'femur': (24474, 11000, 'bone'), 'patella': (24486, 1300, 'bone'), 'tibia': (24477, 6800, 'bone'),
  'fibula': (24480, 4000, 'bone'),
  'talus': (24482, 2000, 'bone'), 'calcaneus': (24497, 2000, 'bone'), 'navicular': (24500, 1200, 'bone'),
  'cuboid': (24528, 1200, 'bone'), 'cun1': (24521, 900, 'bone'), 'cun2': (24523, 700, 'bone'), 'cun3': (24525, 700, 'bone'),
  'mt1': (24507, 1200, 'bone'), 'mt2': (24509, 1000, 'bone'), 'mt3': (24511, 1000, 'bone'), 'mt4': (24513, 1000, 'bone'), 'mt5': (24515, 1000, 'bone'),
  'gmax': (22328, 9000, 'muscle'), 'gmed': (22330, 8000, 'muscle'), 'tfl': (22425, 4000, 'muscle'),
  'vl': (38930, 10000, 'muscle'), 'rf': (38928, 7000, 'muscle'), 'bfl': (45888, 6000, 'muscle'), 'bfs': (45891, 3000, 'muscle'),
  'vm': (38932, 8000, 'muscle'), 'vi': (38934, 6000, 'muscle'),  # patellofemoral pain (ADR 0017)
  'itb': (58776, 22000, 'itb'),
}
def to3(v):
    v = np.asarray(v, float)
    return np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1) / 10.0

meshes = {}
for k, (fid, target, grp) in PARTS.items():
    m = trimesh.load(f'{SRC}FMA{fid}.stl')
    m.merge_vertices()
    v, f = m.vertices, m.faces
    if len(f) > target:
        v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=1 - target / len(f))
    mm = trimesh.Trimesh(to3(v), f, process=True)
    mm.merge_vertices(); mm.remove_unreferenced_vertices()
    # keep largest components only for ITB (drop stray fragments) and fix winding
    trimesh.repair.fix_normals(mm, multibody=True)
    meshes[k] = mm
    print(k, len(f), '->', len(mm.faces))

fem = meshes['femur'].vertices
# hip centre: least-squares sphere fit on femoral head (medial = -x side, top)
top = fem[:, 1].max()
head = fem[(fem[:, 1] > top - 5.5) & (fem[:, 0] < np.percentile(fem[:, 0], 45))]
A = np.c_[2 * head, np.ones(len(head))]; b = (head ** 2).sum(1)
c = np.linalg.lstsq(A, b, rcond=None)[0]; hip = c[:3]; hipR = np.sqrt(c[3] + (hip ** 2).sum())
# knee: epicondyles = most lateral / most medial femur points in distal band
fbot = fem[:, 1].min()
band = fem[(fem[:, 1] > fbot + 1.2) & (fem[:, 1] < fbot + 6.0)]
lfe = band[band[:, 0].argmax()]; mfe = band[band[:, 0].argmin()]
pivot = (lfe + mfe) / 2; axis = (lfe - mfe); axis /= np.linalg.norm(axis)
# tibia landmarks
tib = meshes['tibia'].vertices; ttop = tib[:, 1].max()
tb = tib[(tib[:, 1] < ttop - 1.5) & (tib[:, 1] > ttop - 4.0)]
score = tb[:, 0] * 0.55 - tb[:, 2] * 0.85  # lateral(+x) & anterior(-z)
gerdy = tb[score.argmax()]
# ITB distal: nearest ITB point lateral of LFE -> fat pad between
itbv = meshes['itb'].vertices
near = itbv[np.abs(itbv[:, 1] - lfe[1]) < 1.2]
near = near[np.abs(near[:, 2] - lfe[2]) < 2.0]
itb_at_lfe = near[near[:, 0].argmin()] if len(near) else lfe + [0.6, 0, 0]
crest = meshes['pelvisR'].vertices; crest_top = crest[crest[:, 1].argmax()]
# patellofemoral landmarks (ADR 0017). BodyParts3D has no patellar or quadriceps tendon,
# so the app draws them as labelled illustrations between these points.
pat = meshes['patella'].vertices; pspan = np.ptp(pat[:, 1])
pat_base = pat[pat[:, 1] > pat[:, 1].max() - 0.15 * pspan].mean(0)   # superior pole
pat_apex = pat[pat[:, 1] < pat[:, 1].min() + 0.15 * pspan].mean(0)   # inferior pole
tt = tib[(tib[:, 1] < ttop - 2.5) & (tib[:, 1] > ttop - 6.0)]
tib_tub = tt[tt[:, 2].argmin()]                                         # most anterior point
rfv = meshes['rf'].vertices
rf_low = rfv[(rfv[:, 1] > pat_base[1] + 2.0) & (rfv[:, 1] < pat_base[1] + 5.0)]
quad_top = rf_low.mean(0) if len(rf_low) else pat_base + [0, 4.0, 0]
# trochlear groove: in slices of the distal femur, the deepest point of the anterior surface
# between the condyles (anterior is -z). The groove's x is the median over the slices, so the
# line is smooth; each slice then gives the most anterior bone point at that x.
fx_lo, fx_hi = mfe[0] + 0.3 * (lfe[0] - mfe[0]), mfe[0] + 0.7 * (lfe[0] - mfe[0])
slices, xs = [], []
for y in np.linspace(fbot + 1.3, fbot + 3.8, 6):
    sl = fem[np.abs(fem[:, 1] - y) < 0.25]
    sl = sl[(sl[:, 2] < np.median(sl[:, 2])) & (sl[:, 0] > fx_lo) & (sl[:, 0] < fx_hi)]  # anterior half
    bins = np.linspace(fx_lo, fx_hi, 9)
    front = [sl[(sl[:, 0] >= a) & (sl[:, 0] < b)] for a, b in zip(bins[:-1], bins[1:])]
    front = [f[f[:, 2].argmin()] for f in front if len(f) >= 3]
    if len(front) >= 5:
        slices.append((y, sl)); xs.append(max(front, key=lambda v: v[2])[0])
gx = float(np.median(xs)) if xs else float(pivot[0])
groove = []
for y, sl in slices:
    near = sl[np.abs(sl[:, 0] - gx) < 0.3]
    if len(near): groove.append(np.array([gx, y, near[:, 2].min()]))

shift = -pivot
for m in meshes.values(): m.apply_translation(shift)
P = lambda p: (np.asarray(p) + shift).round(3).tolist()
meta = dict(hip=P(hip), hipR=round(float(hipR), 2), pivot=[0, 0, 0], axis=axis.round(4).tolist(), lfe=P(lfe), mfe=P(mfe), gerdy=P(gerdy),
            itbAtLfe=P(itb_at_lfe), crestTop=P(crest_top), patellaBase=P(pat_base), patellaApex=P(pat_apex),
            tibialTuberosity=P(tib_tub), quadTendonTop=P(quad_top), trochlea=[P(g) for g in groove],
            parts={k: PARTS[k][2] for k in PARTS}, anchors={})
# label anchors: most lateral point of each part at a characteristic height
for k in ['gmax', 'gmed', 'tfl', 'vl', 'itb', 'rf', 'bfl']:
    v = meshes[k].vertices; ymid = np.percentile(v[:, 1], 60 if k != 'itb' else 45)
    sl = v[np.abs(v[:, 1] - ymid) < 1.5]
    meta['anchors'][k] = (sl[sl[:, 0].argmax()] + [1.5, 0, 0]).round(2).tolist()
for k, m in meshes.items():
    b = m.bounds; meta.setdefault('bounds', {})[k] = b.round(2).tolist()
print(json.dumps({k: meta[k] for k in ['hip', 'hipR', 'axis', 'lfe', 'mfe', 'gerdy', 'itbAtLfe', 'crestTop', 'patellaBase', 'patellaApex', 'tibialTuberosity', 'quadTendonTop', 'trochlea']}))
scene = trimesh.Scene()
for k, m in meshes.items(): scene.add_geometry(m, node_name=k, geom_name=k)
glb = scene.export(file_type='glb')
open('anatomy.glb', 'wb').write(glb); json.dump(meta, open('meta.json', 'w'))
print('GLB MB', round(len(glb) / 1e6, 2))
