import type { Region } from '@atlas/content-schema';
import { Link } from '@tanstack/react-router';
import { type MouseEvent, useRef, useState } from 'react';
import goat from '../../../../docs/design/assets/goat.svg';
import legs from '../../../../docs/design/assets/legs.svg';
import footDark from '../../../../docs/design/assets/region-foot-dark.svg';
import footLight from '../../../../docs/design/assets/region-foot-light.svg';
import hipDark from '../../../../docs/design/assets/region-hip-dark.svg';
import hipLight from '../../../../docs/design/assets/region-hip-light.svg';
import kneeDark from '../../../../docs/design/assets/region-knee-dark.svg';
import kneeLight from '../../../../docs/design/assets/region-knee-light.svg';
import shinDark from '../../../../docs/design/assets/region-shin-dark.svg';
import shinLight from '../../../../docs/design/assets/region-shin-light.svg';
import {
  type AreaId,
  firstRegion,
  type HomeInjury,
  listByArea,
  nearest,
  spotsWith,
} from '../regions';
import { PAGE_TITLE } from './PageIntro';
import { Scenery } from './Scenery';

const CIRCLE: Record<AreaId, { light: string; dark: string }> = {
  hip: { light: hipLight, dark: hipDark },
  knee: { light: kneeLight, dark: kneeDark },
  shin: { light: shinLight, dark: shinDark },
  foot: { light: footLight, dark: footDark },
};

/** The viewBox of legs.svg. Spots, the line and the night beam share its units. */
const BOX = { x: 120, y: 0, w: 620, h: 930 };
const place = (x: number, y: number) => ({
  left: `${((x - BOX.x) / BOX.w) * 100}%`,
  top: `${((y - BOX.y) / BOX.h) * 100}%`,
});

/** Where the note starts on a wide screen: beside the legs, and above the near hills and the trees,
 * where its links would lose their contrast. */
const NOTE_X = 712;
const noteY = (spotY: number) => Math.min(372, Math.max(40, spotY - 112));

/** For what is put in at a newly picked spot (#237). A transition, not a keyframe animation: it starts
 * only on a new element, and styles.css turns it off for reduced motion and a switch of look. */
const FADE_IN =
  'transition-opacity duration-(--motion-open) ease-(--motion-ease) starting:opacity-0';

const OR = new Intl.ListFormat('vi', { type: 'disjunction' });

/**
 * The home page (HOME-1, HOME-2). Everything about injuries comes from their data: an injury with
 * a page shows up in the list and on the legs, and nothing here names one.
 */
export function Home({ injuries }: { injuries: readonly HomeInjury[] }) {
  const spots = spotsWith(injuries);
  const [picked, setPicked] = useState<Region>();
  const region = picked ?? firstRegion(injuries);
  // The first note is part of the page: only a pick fades in.
  const fade = picked ? FADE_IN : '';
  const spot = spots.find((s) => s.region === region);
  return (
    // The page starts under the header, so that the sky covers both.
    <main className="relative isolate -mt-14 grid overflow-x-clip grid-cols-[minmax(24px,1fr)_minmax(0,1228px)_minmax(24px,1fr)] pt-14 phone:min-h-[792px] phone:grid-rows-[auto_1fr]">
      <Scenery />
      <h1 className={`${PAGE_TITLE} col-start-2 row-start-1 mt-5 max-phone:mt-3 max-phone:-mr-5`}>
        Chấn thương thường gặp
      </h1>
      {/* On a phone this box dissolves: the legs stay in the landscape, the note goes below it. */}
      <div className="relative col-start-2 row-span-full ml-[max(362px,39.2%)] w-[clamp(300px,35vw,446px)] self-end phone:-mb-[5px] max-phone:contents">
        <Legs spots={spots} region={region} fade={fade} onPick={setPicked} />
        {spot && <SpotNote spot={spot} fade={fade} />}
      </div>
      <InjuryList injuries={injuries} />
    </main>
  );
}

type Spot = ReturnType<typeof spotsWith<HomeInjury>>[number];

function Legs({
  spots,
  region,
  fade,
  onPick,
}: {
  spots: Spot[];
  region: Region | undefined;
  fade: string;
  onPick: (region: Region) => void;
}) {
  const box = useRef<HTMLFieldSetElement>(null);
  const picked = spots.find((s) => s.region === region);
  const pick = (own: Region) => (e: MouseEvent) => {
    const r = box.current?.getBoundingClientRect();
    // On a phone neighbouring targets overlap, so a tap goes to the nearest spot, not to the one
    // drawn on top. A key press has no position (`detail` is 0) and picks its own.
    const near =
      e.detail > 0 && r
        ? nearest(
            spots,
            BOX.x + ((e.clientX - r.left) / r.width) * BOX.w,
            BOX.y + ((e.clientY - r.top) / r.height) * BOX.h,
          )
        : own;
    onPick(near ?? own);
  };
  return (
    <fieldset
      ref={box}
      aria-label="Chọn chỗ đau trên hình chân"
      className="relative m-0 min-w-0 border-0 p-0 max-phone:col-start-2 max-phone:row-start-2 max-phone:mt-10 max-phone:mb-[33px] max-phone:ml-[4.7vw] max-phone:w-[min(69vw,340px)]"
    >
      <div className="absolute top-[19.5%] left-[12.7%] aspect-square w-[22.3%] rounded-full bg-action/35 night:hidden" />
      <img src={legs} alt="" width={BOX.w} height={BOX.h} className="block h-auto w-full" />
      <img src={goat} alt="" className="absolute bottom-0 left-[106.8%] w-[22.7%]" />
      <svg
        viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`}
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        aria-hidden
      >
        {/* The hem of the shirt, fading into the sky, in the whites of legs.svg. */}
        <mask id="shirt-fade" maskUnits="userSpaceOnUse" x="390" y="-95" width="220" height="125">
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.6" stopColor="#fff" />
          </linearGradient>
          <rect x="390" y="-95" width="220" height="125" fill="url(#fade)" />
        </mask>
        <g mask="url(#shirt-fade)">
          <path fill="#fff3d6" d="M403 -95H599L591 26H410Z" />
          <path fill="rgba(60,20,40,.2)" d="M403 -95H466L482 26H410Z" />
        </g>
        {picked && <Beam key={`beam-${picked.region}`} x={picked.x} y={picked.y} fade={fade} />}
        {picked && (
          <path
            key={`line-${picked.region}`}
            className={`stroke-text max-phone:hidden ${fade}`}
            fill="none"
            strokeWidth="2"
            d={`M${picked.x} ${picked.y}L${NOTE_X - 26} ${noteY(picked.y) + 18}H${NOTE_X - 10}`}
          />
        )}
      </svg>
      {spots.map((s) => (
        <button
          key={s.region}
          type="button"
          aria-label={s.name}
          aria-pressed={s.region === region}
          onClick={pick(s.region)}
          style={place(s.x, s.y)}
          className="group absolute grid size-11 -translate-1/2 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0"
        >
          <span className="size-4 rounded-full border-[3px] border-on-action bg-stage-text transition-[width,height,border-width,background-color] duration-(--motion-open) ease-(--motion-ease) group-hover:bg-action group-aria-pressed:size-6 group-aria-pressed:border-4 group-aria-pressed:bg-action" />
        </button>
      ))}
    </fieldset>
  );
}

/** At night the goat's head lamp lights the picked spot. */
function Beam({ x, y, fade }: { x: number; y: number; fade: string }) {
  const lamp = { x: 822, y: 768 };
  const reach = Math.hypot(x - lamp.x, y - lamp.y);
  const [dx, dy] = [((lamp.y - y) / reach) * 40, ((x - lamp.x) / reach) * 40];
  return (
    <g className={`hidden fill-accent opacity-30 night:block ${fade}`}>
      <path d={`M${lamp.x} ${lamp.y}L${x + dx} ${y + dy}L${x - dx} ${y - dy}Z`} />
      <circle cx={x} cy={y} r="40" />
    </g>
  );
}

/** Names what can hurt there, never a conclusion (BR-8). "Hỏi trợ lý" comes with #190. */
function SpotNote({ spot, fade }: { spot: Spot; fade: string }) {
  const names = spot.injuries.map(
    ({ title }) => title.vi.charAt(0).toLowerCase() + title.vi.slice(1),
  );
  let next = 0;
  return (
    <section
      aria-live="polite"
      aria-labelledby="spot-name"
      data-testid="spot-note"
      style={{
        left: `${((NOTE_X - BOX.x) / BOX.w) * 100}%`,
        top: `${(noteY(spot.y) / BOX.h) * 100}%`,
      }}
      className="absolute w-[clamp(186px,21vw,236px)] max-phone:static max-phone:col-start-2 max-phone:row-start-3 max-phone:mt-6 max-phone:w-auto"
    >
      {/* New for each spot, inside a live region that stays: the old text is gone at once, and a
          screen reader gets the new one as a single change. */}
      <div key={spot.region} className={fade}>
        <h2 id="spot-name" className="m-0 text-[20px] leading-[1.35] font-bold">
          {spot.name}
        </h2>
        <p className="mt-1 mb-0 leading-[1.55]">
          Có thể do{' '}
          {OR.formatToParts(names).map((part) => {
            const injury = part.type === 'element' ? spot.injuries[next++] : undefined;
            return injury ? (
              <InjuryLink
                key={injury.slug}
                slug={injury.slug}
                className="font-semibold underline-offset-4"
              >
                {part.value}
              </InjuryLink>
            ) : (
              part.value
            );
          })}
          .
        </p>
      </div>
    </section>
  );
}

function InjuryList({ injuries }: { injuries: readonly HomeInjury[] }) {
  return (
    <div
      data-testid="injury-list"
      className="col-start-2 mt-4 flex max-w-[355px] flex-col gap-[15px] self-start pb-10 max-phone:row-start-4 max-phone:mt-7 phone:row-start-2"
    >
      {listByArea(injuries).map((area) => (
        <section key={area.id} aria-labelledby={`area-${area.id}`} className="flex gap-[18px]">
          {/* Lazy: the one hidden by the look is never downloaded. */}
          <img
            src={CIRCLE[area.id].light}
            alt=""
            loading="lazy"
            className={`${PICTURE} night:hidden`}
          />
          <img
            src={CIRCLE[area.id].dark}
            alt=""
            loading="lazy"
            className={`${PICTURE} hidden night:block`}
          />
          <div>
            <h2
              id={`area-${area.id}`}
              className="m-0 text-[15px] leading-[1.4] font-bold text-warn"
            >
              {area.name}
            </h2>
            <ul className="m-0 list-none p-0">
              {area.injuries.map(({ slug, title }) => (
                <li key={slug}>
                  <InjuryLink
                    slug={slug}
                    className="block w-fit leading-[30px] font-semibold text-text no-underline decoration-2 underline-offset-[5px] hover:underline max-phone:py-[11px] max-phone:leading-[22px]"
                  >
                    {title.vi}
                  </InjuryLink>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}

const PICTURE = 'size-[72px] flex-none max-phone:size-[60px]';

function InjuryLink({
  slug,
  className,
  children,
}: {
  slug: string;
  className: string;
  children: string;
}) {
  return (
    <Link to="/$injury" params={{ injury: slug }} className={className}>
      {children}
    </Link>
  );
}
