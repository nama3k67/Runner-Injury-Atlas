import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSummary, MAX_CHARS, MAX_LINES } from './pr-summary.mjs';

const good = `## Summary

**What is new:** Readers can send a comment under an injury page.

**Design:** https://github.com/o/r/issues/1

**Preview:** https://feat-comments.runner-atlas.pages.dev/achilles

**How to test:**

- [ ] Send a comment with a nickname → "waiting for approval" shows, the comment does not
- [ ] Approve it at /admin → it shows on the page after a reload

**Your call:** nothing

Closes #1

<details>
<summary>Details</summary>

${'A long report. '.repeat(500)}
</details>
`;

describe('checkSummary', () => {
  it('accepts a short summary, however long the details are', () => {
    expect(checkSummary(good)).toEqual([]);
  });

  it('rejects an empty body and a body without the heading', () => {
    expect(checkSummary('')).toHaveLength(1);
    expect(checkSummary(null)).toHaveLength(1);
    expect(checkSummary('## What and why\n\nText')[0]).toContain('## Summary');
  });

  it('wants the summary first', () => {
    expect(checkSummary(`Some text\n\n${good}`)[0]).toContain('first');
  });

  it('names each part that is missing or left empty', () => {
    expect(checkSummary(good.replace('**Your call:** nothing', ''))[0]).toContain('Your call');
    expect(checkSummary(good.replace(/(Design:\*\*).*/, '$1 <!-- a link -->'))[0]).toContain(
      'Design',
    );
  });

  it('rejects a checklist with nothing in it', () => {
    expect(checkSummary(good.replace(/- \[ \].*\n/g, ''))[0]).toContain('How to test');
  });

  it('wants an expected result for every step', () => {
    const vague = good.replace(/ → it shows.*/, '');
    expect(checkSummary(vague)).toHaveLength(1);
    expect(checkSummary(vague)[0]).toContain('Approve it at /admin');
  });

  it('accepts "nothing to test" for a change nobody can see', () => {
    const none = good.replace(/- \[ \].*\n/g, '').replace('test:**', 'test:** nothing to test');
    expect(checkSummary(none)).toEqual([]);
  });

  it('rejects a summary that is too long', () => {
    const lines = good.replace(
      '- [ ] Send',
      `${'- [ ] Do it → see it\n'.repeat(MAX_LINES)}- [ ] Send`,
    );
    expect(checkSummary(lines).join()).toContain(`${MAX_LINES} lines`);
    const chars = good.replace('Readers', 'very long '.repeat(MAX_CHARS / 9));
    expect(checkSummary(chars).join()).toContain(`${MAX_CHARS} characters`);
  });

  it('reads a body with Windows line ends, as GitHub sends it', () => {
    expect(checkSummary(good.replace(/\n/g, '\r\n'))).toEqual([]);
  });

  it('rejects the template as it is, and finds its heading and parts', () => {
    const template = readFileSync(
      new URL('../../.github/pull_request_template.md', import.meta.url),
      'utf8',
    );
    const issues = checkSummary(template);
    expect(issues).toHaveLength(5);
    expect(issues.every((i) => i.includes('is empty'))).toBe(true);
  });
});
