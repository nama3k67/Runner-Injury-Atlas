"""Convert the BodyParts3D meshes of the right lower leg and foot into the Achilles model (#250).
Same coordinate change and licence as process.py: x lateral, y up, anterior -z, centimetres.
Origin is moved to the ankle pivot.
"""
import json, sys
import numpy as np, trimesh, fast_simplification as fs
from scipy.spatial import cKDTree

SRC = sys.argv[1] if len(sys.argv) > 1 else 'repo/assets/BodyParts3D_data/stl/'
PARTS = {  # key: (FMA id, target faces, group)
  'achilles': (258847, 9000, 'tendon'),
  'gastrocMedial': (45957, 7000, 'muscle'), 'gastrocLateral': (45960, 6000, 'muscle'), 'soleus': (22558, 7000, 'muscle'),
  'tibia': (24477, 6800, 'bone'), 'fibula': (24480, 4000, 'bone'),
  'talus': (24482, 2000, 'bone'), 'calcaneus': (24497, 3000, 'bone'), 'navicular': (24500, 1200, 'bone'),
  'cuboid': (24528, 1200, 'bone'), 'cun1': (24521, 900, 'bone'), 'cun2': (24523, 700, 'bone'), 'cun3': (24525, 700, 'bone'),
  'mt1': (24507, 1200, 'bone'), 'mt2': (24509, 1000, 'bone'), 'mt3': (24511, 1000, 'bone'), 'mt4': (24513, 1000, 'bone'), 'mt5': (24515, 1000, 'bone'),
  # toe bones, big toe = 1: proximal, middle (the big toe has none), distal
  'pp1': (43253, 700, 'bone'), 'pp2': (32634, 500, 'bone'), 'pp3': (32636, 500, 'bone'), 'pp4': (32638, 500, 'bone'), 'pp5': (32640, 500, 'bone'),
  'mp2': (32642, 300, 'bone'), 'mp3': (32644, 300, 'bone'), 'mp4': (32646, 300, 'bone'), 'mp5': (230986, 300, 'bone'),
  'dp1': (32650, 500, 'bone'), 'dp2': (32652, 300, 'bone'), 'dp3': (32654, 300, 'bone'), 'dp4': (32656, 300, 'bone'), 'dp5': (32658, 300, 'bone'),
}

def to3(v):
    v = np.asarray(v, float)
    return np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1) / 10.0

meshes, full = {}, {}  # decimated for the GLB; full resolution for the landmarks
for k, (fid, target, _) in PARTS.items():
    m = trimesh.load(f'{SRC}/FMA{fid}.stl')
    m.merge_vertices()
    # the muscle and tendon meshes come with a few loose crumbs of 2 to 30 triangles
    m = max(m.split(only_watertight=False), key=lambda c: len(c.faces))
    full[k] = to3(m.vertices)
    v, f = m.vertices, m.faces
    if len(f) > target:
        v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=1 - target / len(f))
    mm = trimesh.Trimesh(to3(v), f, process=True)
    mm.merge_vertices(); mm.remove_unreferenced_vertices()
    trimesh.repair.fix_normals(mm, multibody=True)
    meshes[k] = mm
    print(k, len(m.faces), '->', len(mm.faces))

unit = lambda a: a / np.linalg.norm(a)
touching = lambda a, b, cm: a[cKDTree(b).query(a)[0] < cm]
# ankle: the pivot is midway between the tips of the two ankle bumps, close to the centre of the
# talus's rounded top. The axis runs between the points where the bumps stick out most; a line
# through the tips would tilt more and swing the foot sideways as the heel lifts.
fib, tib = full['fibula'], full['tibia']
ankle = (fib[fib[:, 1].argmin()] + tib[tib[:, 1].argmin()]) / 2
low = lambda v: v[v[:, 1] < v[:, 1].min() + 3]
lateral, medial = low(fib)[low(fib)[:, 0].argmax()], low(tib)[low(tib)[:, 0].argmin()]
# ball of the foot: each toe bends at the head of its own metatarsal, because the five heads lie on
# an arc. They share one axis, from the first head to the fifth.
def head(k):
    v = full[k]; z = v[:, 2]
    return v[z < z.min() + 0.15 * np.ptp(z)].mean(0)
toes = [head(f'mt{i}') for i in range(1, 6)]
# tendon: the middle of where it touches the heel bone, and of where it touches the gastrocnemius
tendon = full['achilles']
heel = touching(tendon, full['calcaneus'], 0.2).mean(0)
calf = touching(tendon, np.vstack([full['gastrocMedial'], full['gastrocLateral']]), 0.2).mean(0)

P = lambda p: (np.asarray(p) - ankle).round(3).tolist()
for m in meshes.values(): m.apply_translation(-ankle)
meta = dict(anklePivot=[0, 0, 0], ankleAxis=unit(lateral - medial).round(4).tolist(),
            toeJoints=[P(t) for t in toes], toeAxis=unit(toes[4] - toes[0]).round(4).tolist(),
            tendonHeel=P(heel), tendonCalf=P(calf),
            parts={k: p[2] for k, p in PARTS.items()},
            bounds={k: m.bounds.round(2).tolist() for k, m in meshes.items()})
print(json.dumps({k: v for k, v in meta.items() if k not in ('parts', 'bounds')}))
scene = trimesh.Scene()
for k, m in meshes.items(): scene.add_geometry(m, node_name=k, geom_name=k)
glb = scene.export(file_type='glb')
open('achilles-right.glb', 'wb').write(glb); json.dump(meta, open('achilles-right.meta.json', 'w'))
print('faces', sum(len(m.faces) for m in meshes.values()), 'GLB MB', round(len(glb) / 1e6, 2))
