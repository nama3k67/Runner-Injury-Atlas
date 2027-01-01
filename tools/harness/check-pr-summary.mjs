#!/usr/bin/env node
// CI: PR_BODY="…" node tools/harness/check-pr-summary.mjs
// Fails when the PR has no short summary for the maintainer. See pr-summary.mjs.
import { checkSummary } from './pr-summary.mjs';

const issues = checkSummary(process.env.PR_BODY);
if (issues.length > 0) {
  console.error('The summary for the maintainer needs work (ADR 0024):');
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
console.log('The summary is there and short.');
