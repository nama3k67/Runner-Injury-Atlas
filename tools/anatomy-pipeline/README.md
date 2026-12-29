# Anatomy pipeline

Turns BodyParts3D STL meshes into the web-ready models in `apps/web/public/anatomy/`, each with a
landmark file (`.meta.json`) next to it:

| Model                | Script        | Structures                                                              |
| -------------------- | ------------- | ----------------------------------------------------------------------- |
| `leg-right.glb`      | `process.py`  | Pelvis to foot, for ITBS and patellofemoral pain                        |
| `achilles-right.glb` | `achilles.py` | Calf muscles, Achilles tendon, lower leg and foot with its 14 toe bones |

Run by hand when the set of structures changes. Not part of `pnpm check` yet; porting it
to TypeScript (gltf-transform + meshopt) so it can run in CI is
[#24](https://github.com/nama3k67/runner-injury-atlas/issues/24).

```bash
# 1. Fetch only the STL files listed in PARTS (sparse checkout keeps this small)
git clone --filter=blob:none --no-checkout --depth 1 \
  https://github.com/Kevin-Mattheus-Moerman/BodyParts3D.git repo
# checkout assets/BodyParts3D_data/stl/FMA<id>.stl for each id in the script's PARTS

# 2. Process
pip install trimesh fast-simplification numpy scipy
python3 process.py        # writes anatomy.glb and meta.json in the current folder
python3 achilles.py       # writes achilles-right.glb and achilles-right.meta.json there
```

What `process.py` does:

1. Decimates each mesh to a per-part triangle budget (about 160k triangles in total).
2. Converts BodyParts3D coordinates (mm, Z up) to centimetres, Y up, keeping the right leg
   a right leg (a proper rotation, not a mirror).
3. Computes landmarks: hip joint centre (least-squares sphere fit of the femoral head),
   knee flexion axis (line through the femoral epicondyles), lateral epicondyle, Gerdy's
   tubercle, iliac crest; for patellofemoral pain, the patella's poles, the tibial tuberosity,
   where the quadriceps tendon starts, and the trochlear groove (points up the front of the
   femur).
4. Moves the origin to the knee pivot and exports one GLB with a named node per structure.

What `achilles.py` does differently:

1. Keeps only the largest piece of each mesh: the muscles and the tendon come with a few loose
   crumbs.
2. Takes landmarks from the full-resolution meshes: the ankle pivot and axis (from the two ankle
   bumps), one joint for each toe and their shared axis (from the metatarsal heads), and where the
   tendon touches the heel bone and the gastrocnemius.
3. Moves the origin to the ankle pivot. The gastrocnemius reaches above the knee, where it starts
   on the femur; the femur is not in this model.

Licence of the input and output: CC BY-SA 2.1 Japan, see `NOTICE.md`.

Note on the quadriceps: in BodyParts3D the four quadriceps meshes (`rf`, `vl`, `vm`, `vi`)
continue past the patella down to the tibia, so the patellar tendon is folded into them
rather than being a structure of its own. The app draws the tendons as illustrations from
the landmarks above (ADR 0017).
