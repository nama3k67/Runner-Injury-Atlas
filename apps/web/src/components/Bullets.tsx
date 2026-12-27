import { Inline } from './RichText';

/** A list of content sentences, one idea each. */
export function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0 flex flex-col gap-2 pl-5">
      {items.map((t) => (
        <li key={t}>
          <Inline text={t} />
        </li>
      ))}
    </ul>
  );
}
