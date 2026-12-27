const VARY = [0.82, 0.6, 1, 0.7, 0.9, 0.55, 0.78, 0.95, 0.65, 0.86];

/** A row of firs, repeated every 640 px: x, and height as a share of the tallest. */
const row = (count: number, tallest: number) =>
  Array.from({ length: count }, (_, i) => {
    const vary = VARY[(i * 7) % VARY.length] ?? 1;
    const x = Math.round(((i + 0.5) * 640) / count + (vary - 0.78) * 70);
    // Drawn again one tile away, so that a fir on the seam is not cut in half.
    return [x - 640, x, x + 640].map((at) => fir(at, tallest * vary)).join('');
  }).join('');

/** Three stacked triangles and a trunk, standing on y = 190. */
const fir = (x: number, h: number) => {
  const tier = (top: number, bottom: number, half: number) =>
    `M${x} ${190 - h * top}l${h * half} ${h * (top - bottom)}h${-2 * h * half}z`;
  return `${tier(1, 0.6, 0.12)}${tier(0.8, 0.35, 0.17)}${tier(0.58, 0.1, 0.22)}M${x - 2} 190v${-h * 0.12}h4v${h * 0.12}z`;
};

const FAR_TREES = row(17, 95);
const NEAR_TREES = row(6, 180);
// Fixed places: the prerendered page and the browser must draw the same sky.
const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: `${(i * 61.8) % 100}%`,
  y: `${(i * 37.3) % 72}%`,
  r: i % 5 === 0 ? 1.4 : 0.8,
}));

/** The landscape behind the legs. Decoration only; every colour is a `scene-` token. */
export function Scenery() {
  return (
    <div
      aria-hidden
      className="relative -z-10 col-span-full col-start-1 row-start-1 row-end-3 -mt-14 overflow-hidden bg-linear-to-b from-scene-sky to-scene-sky-low phone:-row-end-1"
    >
      <svg
        className="absolute inset-0 hidden size-full fill-text opacity-60 night:block"
        aria-hidden
      >
        {STARS.map((s) => (
          <circle key={s.x} cx={s.x} cy={s.y} r={s.r} />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-1.5 h-[clamp(202px,23.5vw,300px)] max-phone:bottom-9.5 max-phone:h-[200px]">
        <svg
          className="absolute size-full"
          viewBox="0 0 1280 300"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            className="fill-scene-far"
            d="M0 164C60 156 100 144 160 144S260 150 320 148S420 138 480 138S590 154 640 152C740 148 800 100 880 62C960 26 1060 4 1150 4C1210 4 1250 12 1280 20V300H0Z"
          />
          <path
            data-testid="near-hills"
            className="fill-scene-mid"
            d="M0 210C60 200 100 200 160 200S320 226 400 226S560 206 620 190S720 166 780 170S880 184 940 172S1080 132 1200 128C1240 128 1260 132 1280 136V300H0Z"
          />
        </svg>
        {/* As tall as its box, whatever the width: only the sides are cut. */}
        <svg
          className="absolute inset-x-0 bottom-0 h-[63.3%] w-full"
          viewBox="0 0 3840 190"
          preserveAspectRatio="xMidYMax slice"
          aria-hidden
        >
          <pattern id="firs" width="640" height="190" patternUnits="userSpaceOnUse">
            <path className="fill-scene-tree" d={FAR_TREES} />
            <path className="fill-scene-tree-near" d={NEAR_TREES} />
          </pattern>
          <rect width="100%" height="100%" fill="url(#firs)" />
        </svg>
      </div>
      {/* On a wide screen the ground goes on into the footer. */}
      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-scene-edge max-phone:h-9.5 max-phone:border-t-[6px] max-phone:border-scene-edge max-phone:bg-scene-ground" />
    </div>
  );
}
