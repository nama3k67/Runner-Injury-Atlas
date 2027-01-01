/**
 * The maintainer reads one thing in a PR: "Summary", at the top (ADR 0024).
 * This sensor fails a PR whose summary is missing, unfinished or too long, or
 * whose test steps do not say what should happen. Pure so it is unit-tested
 * (pr-summary.test.mjs); check-pr-summary.mjs runs it in CI.
 */

export const MAX_LINES = 20;
export const MAX_CHARS = 1800;
const TEST = 'How to test';
const PARTS = ['What is new', 'Design', 'Preview', TEST, 'Your call'];

/**
 * @param {string | null | undefined} body  the PR description
 * @returns {string[]}  what is wrong, and what to do; empty when it is fine
 */
export function checkSummary(body) {
  const text = (body ?? '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const match = /^## Summary[ \t]*$/m.exec(text);
  if (!match)
    return ['No "## Summary". Start from .github/pull_request_template.md and write it first.'];

  const issues = [];
  if (text.slice(0, match.index).trim() !== '')
    issues.push('"Summary" must come first. Move the rest under "Details".');

  // Up to the details, the next heading or the line that links the issue.
  const rest = text.slice(match.index + match[0].length);
  const summary = rest.split(/^(?:<details>|#{1,6} |(?:Closes|Refs|Fixes) )/m)[0] ?? '';

  for (const [i, part] of PARTS.entries()) {
    const start = summary.indexOf(`**${part}:**`);
    if (start === -1) {
      issues.push(`"${part}" is missing.`);
      continue;
    }
    const after = summary.slice(start + part.length + 5);
    const next = PARTS.slice(i + 1)
      .map((p) => after.indexOf(`**${p}:**`))
      .filter((n) => n !== -1);
    const value = after.slice(0, next.length > 0 ? Math.min(...next) : undefined);
    if (value.replace(/- \[[ x]\]/gi, '').trim() === '') {
      issues.push(`"${part}" is empty.`);
      continue;
    }
    if (part !== TEST) continue;
    for (const [, step] of value.matchAll(/^- \[[ x]\][ \t]*(.+)$/gim))
      if (!/(→|->)\s*\S/.test(step ?? ''))
        issues.push(`"${step}" has no expected result. Write it as: do this → see that.`);
  }

  const lines = summary.split('\n').filter((l) => l.trim() !== '').length;
  if (lines > MAX_LINES)
    issues.push(`${lines} lines, at most ${MAX_LINES} lines. Move detail under "Details".`);
  const chars = summary.trim().length;
  if (chars > MAX_CHARS)
    issues.push(
      `${chars} characters, at most ${MAX_CHARS} characters. Move detail under "Details".`,
    );
  return issues;
}
