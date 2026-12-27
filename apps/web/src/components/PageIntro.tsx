import type { Injury } from '@atlas/content-schema';

type Props = { injury: Pick<Injury, 'title'> & Partial<Pick<Injury, 'summary'>> };

/** `page-title` and `page-title-night` of docs/design/tokens.json; the caller adds the top margin. */
export const PAGE_TITLE =
  'mb-0 text-[clamp(28px,3.4vw,42px)] leading-[1.15] font-bold tracking-[-0.01em] night:font-night night:text-[clamp(30px,3.8vw,48px)] night:tracking-normal';

/** The opening of an injury page: medical name, where it hurts in plain words, then the lead, if any. */
export function PageIntro({ injury }: Props) {
  return (
    <div className="mt-6 mb-6 max-w-(--text-max) max-phone:mt-1.5">
      <p className="m-0 font-semibold text-warn">{injury.title.vi}</p>
      <h1 className={`${PAGE_TITLE} mt-1.5`}>{injury.title.plain}</h1>
      {injury.summary && <p className="mt-3 mb-0 text-[18px] text-muted">{injury.summary}</p>}
    </div>
  );
}
