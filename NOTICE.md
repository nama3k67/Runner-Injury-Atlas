# Third-party notices

## BodyParts3D

The anatomical meshes in `apps/web/public/anatomy/leg-right.glb` and
`apps/web/public/anatomy/achilles-right.glb`, and the model embedded in
`apps/web/public/legacy/v0.3/anatomy.js`, are derived from **BodyParts3D**,
© The Database Center for Life Science (DBCLS), licensed under
[CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en).

- Source: STL export of BodyParts3D v3.0 mirrored at
  <https://github.com/Kevin-Mattheus-Moerman/BodyParts3D>
- Reference: Mitsuhashi N, et al. _BodyParts3D: 3D structure database for anatomical
  concepts._ Nucleic Acids Res. 2009;37:D782–5.
- Changes made to `leg-right.glb`: 29 structures of the right lower limb and pelvis selected;
  meshes decimated; coordinates converted to centimetres, Y up, origin at the knee flexion axis; landmark
  metadata computed (hip centre, knee axis, lateral epicondyle, Gerdy's tubercle, patella
  poles, tibial tuberosity, trochlear groove).
- Changes made to `achilles-right.glb`: 32 structures of the right lower leg and foot selected;
  loose fragments removed; meshes decimated; coordinates converted to centimetres, Y up, origin at
  the ankle; landmark metadata computed (ankle axis, toe joints, ends of the Achilles tendon).
- Both are made by the scripts in `tools/anatomy-pipeline/`.
- The derived meshes and metadata are shared under the same licence (CC BY-SA 2.1 Japan).

The fat pad, Kaplan fibres, compression arrows, and the patellar and quadriceps tendons shown
in the simulation are **not** part of BodyParts3D. They are illustrative shapes added by this
project.

## Fonts

The web app serves these fonts itself, from the `@fontsource/be-vietnam-pro` and
`@fontsource/jetbrains-mono` packages. Both are licensed under the
[SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/);
the full licence text ships in each package's `LICENSE` file.

- **Be Vietnam Pro**: Copyright 2021 The Be Vietnam Pro Project Authors
  (<https://github.com/bettergui/BeVietnamPro>).
- **JetBrains Mono**: Copyright 2020 The JetBrains Mono Project Authors
  (<https://github.com/JetBrains/JetBrainsMono>).
