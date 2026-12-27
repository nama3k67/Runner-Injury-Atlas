import { createContext, useContext } from 'react';
import { sourceIndex } from '../content';
import { paragraphs, tokenize } from '../richtext';

/** The number each source is cited by. A page that lists only its own sources counts them itself. */
export const SourceNumbers = createContext<ReadonlyMap<string, { n: number }>>(sourceIndex);

export function Inline({ text }: { text: string }) {
  const numbers = useContext(SourceNumbers);
  const tokens = tokenize(text);
  return (
    <>
      {tokens.map((t, i) => {
        // Tokens come from one static string, so position is a stable key.
        const key = i;
        if (t.type === 'bold') return <strong key={key}>{t.text}</strong>;
        if (t.type === 'italic') return <em key={key}>{t.text}</em>;
        if (t.type === 'source') {
          const n = numbers.get(t.id)?.n ?? '?';
          return (
            <sup key={key}>
              {/* "1,2", not "12", when sources follow each other (v0.3). */}
              {tokens[i - 1]?.type === 'source' && ','}
              <a href={`#${t.id}`} aria-label={`Nguồn ${n}`}>
                {n}
              </a>
            </sup>
          );
        }
        return <span key={key}>{t.text}</span>;
      })}
    </>
  );
}

export function RichText({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((p) => (
        <p key={p}>
          <Inline text={p} />
        </p>
      ))}
    </>
  );
}
