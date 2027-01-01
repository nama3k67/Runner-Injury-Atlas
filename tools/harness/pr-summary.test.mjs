import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSummary, MAX_CHARS, MAX_LINES } from './pr-summary.mjs';

const good = `## Tóm tắt

**Thêm gì:** Người đọc gửi được bình luận dưới trang Achilles.

**Xem thử:** https://feat-comments.runner-atlas.pages.dev/achilles

**Thử những việc này:**

- [x] Gửi một bình luận
- [x] Duyệt nó ở trang quản trị

**Cần bạn quyết:** không có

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
    expect(checkSummary('## What and why\n\nText')[0]).toContain('Tóm tắt');
  });

  it('wants the summary first', () => {
    expect(checkSummary(`Some text\n\n${good}`)[0]).toContain('first');
  });

  it('names each part that is missing or left empty', () => {
    expect(checkSummary(good.replace('**Cần bạn quyết:** không có', ''))[0]).toContain(
      'Cần bạn quyết',
    );
    expect(checkSummary(good.replace(/(Thêm gì:\*\*).*/, '$1 <!-- one sentence -->'))[0]).toContain(
      'Thêm gì',
    );
  });

  it('rejects a list with nothing to try', () => {
    const empty = good.replace(/- \[x\].*\n/g, '');
    expect(checkSummary(empty)[0]).toContain('Thử những việc này');
  });

  it('rejects a summary that is too long', () => {
    const lines = good.replace('- [x] Gửi', `${'- [x] Một việc\n'.repeat(MAX_LINES)}- [x] Gửi`);
    expect(checkSummary(lines).join()).toContain(`${MAX_LINES} lines`);
    const chars = good.replace('Người đọc', 'rất dài '.repeat(MAX_CHARS / 8));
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
    expect(issues).toHaveLength(4);
    expect(issues.every((i) => i.includes('is empty'))).toBe(true);
  });
});
