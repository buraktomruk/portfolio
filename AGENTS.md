# Portfolio — agent workflow

<!-- factory-policy:v1.0 -->
# Personal Software Factory — shared policy v1.0

- Inspect the actual branch, diff, current docs and scripts before editing. Treat historical release claims as evidence only for their exact SHA.
- Use isolated worktrees, explicit paths and a focused branch/PR. Preserve user edits; never reset or kill unrelated jobs. Check for an existing PR before starting another.
- Write acceptance criteria, reproduce a defect, make the smallest safe change, add meaningful regression coverage and run the repository's existing checks. Never weaken a test to pass.
- Developer and reviewer are separate roles. Review the exact candidate independently; list blocking findings and evidence, not approval by assertion.
- Release evidence must identify SHA, environment, command, status, counts/skips, verification time and remaining blockers. Use PASS/FAIL/BLOCKED/NOT VERIFIED. Mock, local, CI, hosted and physical-device results are distinct.
- A merge and a production publish are separate decisions. Respect stricter project gates and check automatic deployment behavior before merging. Never bypass required CI or fabricate approval; do not increase spending to clear a failure.
- No new recurring costs, paid model/provider calls, billing changes, secret changes, live payments, destructive data operations, or external messages without specific owner authorization. Use synthetic data, least privilege and read-only provider inspection. No private data, secrets, backups or local knowledge in Git, logs, artifacts or public demos.
- Verify artifact provenance, environment isolation, smoke tests, rollback and legal/owner requirements before a production release. Keep release switches off unless explicitly approved.
- Run only approved tools; do not add privileged hooks, broad permissions, MCP credentials or auto-dispatch. Agent instructions are guidance, not a security sandbox.
- Stop speculative feature expansion while release blockers remain; record genuine missing evidence and next action. Do not invent completion percentages, live results, usage or revenue.

## Project-specific boundaries

- Public content, accessibility, SEO and accurate portfolio claims; no private project internals or fabricated results.
- Read `README.md` when present; current source and release scripts take precedence over stale examples. Preserve stricter rules.
- Canonical check entry point: `npm test; npm run lint; npm run build; production audit per .github/workflows/release-checks.yml`. Inspect actual scripts and workflow before execution; do not invoke publishing/live operations as a test.
- Record acceptance criteria, exact candidate SHA, independent review, test evidence, deployment impact and remaining owner blockers in the PR.

## Security standard

Permanent and risk-based. Canonical text: `SECURITY_STANDARD.md` in `buraktomruk/portfolio-release-management`. Stricter project rules take precedence.

- Never hardcode credentials, log sensitive data, or treat a client-side check as authorization. Private data is deny-by-default and isolated per account.
- Docs or cosmetic changes: lightweight checks. Code: secret scan, relevant static analysis, dependency audit when dependencies change, focused regression tests.
- Authentication, authorization, payments, personal data, database, sync or security configuration: also a focused security review, an independent reviewer (different model where practical), negative authorization, account isolation and failure-recovery tests, exact-SHA evidence. Two AI approvals alone do not establish security.
- Release: exact candidate, no confirmed blocking finding, rollback ready; afterwards confirm the production version and smoke test. Never report an unrun check as passed.
- Confirmed credential or cross-account exposure: stop the release, keep sanitized evidence, never print secrets, get approval before disruptive actions.
- No additional spending without explicit approval.
