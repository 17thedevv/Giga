# ADR-011 — Owner approval for the GigaChat academic demo

**Adoption:** [PR #57](https://github.com/17thedevv/Giga/pull/57) introduced this decision. The decision takes effect once an authorized independent project peer approves the exact head of the ratification PR, applicable CI passes, and an authorized maintainer then merges that PR. The ratification PR records the reviewer, approval, and merge. [PR #58](https://github.com/17thedevv/Giga/pull/58) merged before its [formal independent approval](https://github.com/17thedevv/Giga/pull/58#pullrequestreview-6107906361). That review records approval of the decision text. Adopt ADR-011 through a reviewed merge of this ratification record. Until then, the prior release rules apply.

## Decision

The authorized project owner may approve one public, non-production GigaChat academic demo after reviewing the technical evidence and accepting the residual risk. Record the owner's approval, operator, exact application revision and CI, approved start/end and retention dates, local rehearsal results, and required operational checks in the existing release record for [17T-12](https://linear.app/17thedev/issue/17T-12). Independent release review, a second D16 participant and signature, and independent storage sign-off are recommended quality checks for this demo. Record them if performed. The owner may approve with those recommendations outstanding.

This rule supersedes the approval conditions for this demo in [ADR-009](ADR-009-academic-demo-storage-boundary.md) and the deferral proposal in [ADR-010](ADR-010-academic-demo-review-governance.md). It is the academic-demo exception to INV-09. The local technical rehearsal remains required with reproducible results for build/startup, migration and health, synthetic account and conversation persistence after restart, backup and disposable restore, and restored role privileges. Reuse [existing evidence](https://github.com/17thedevv/Giga/pull/55#issuecomment-7269345683) when it matches the release revision. Record who actually performed or verified each check.

## Technical conditions and expiry

- One DigitalOcean Basic Droplet for at most seven days, USD 20 inclusive (up to USD 5 for Gemini), and no extra paid resources. An expired or conditional window that no longer applies needs new dates from the owner.
- Synthetic accounts and non-sensitive demo data only. Keep Agent execution disabled, restrict SSH to the approved source, and keep API and database ports private. Public use requires trusted HTTPS and verified renewal.
- Verify the Gemini project, quota, spending controls and model access before provisioning. Configure a replacement server credential privately. Live acceptance remains capped at 20 provider calls including retries, 1,024 output tokens per request, and 20,480 combined.
- Before provisioning, verify recovery using the owner's separate offline backup identity. Before public demonstration, verify an encrypted off-host copy and disposable database restore. Keep daily and pre-demo encrypted backups, a 24-hour RPO, and a 60-minute RTO. At the approved end, clean up the Droplet and data after verified backup and restore, and retain the encrypted copy through the approved retention date.
- The authorization expires at the end of the approved window. INV-05 and all production security, review, storage, and release rules remain in force.

## Authority to adopt

Changing locked INV-09 requires this explicit ADR, peer review, and a documented transition. Under the current Giga team workflow, the other independent project developer reviews the change (Thư when Trà is the owner and author). A substitute may do so only if the project has formally authorized that person to serve under its current governance. A maintainer can merge after the required approval; owner approval of the demo is separate from adoption of this revision. These are project rules. This ADR asserts no independent-review requirement from DigitalOcean or external law.

PR #57 updated INV-09, the runbooks, and agent instructions together. Ratification activates that transition. After adoption, use this decision for the bounded demo and the standard workflow for everything outside its scope.
