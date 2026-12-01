# Skill Studio 当前工作状态

**Snapshot:** 2026-12-01 · **Current main:** `fe56289293575bdc4006c6a5f7b3d16d72f7cbe6`
**Deployment:** Last verified Pages deployment is `c168d80b39f45e40306dd9b6a8554f24786af18b` via [#46569480503](https://github.com/odango-chan/ca-skill-studio-demo/actions/runs/46569480503). PR #304 merged main as `f38054f5854359e754da5c7e1fca6b740f7242a3` at 2026-12-01T07:26:05Z. PR #306 subsequently merged the profile-upgrade Chat baseline check; current main is `fe56289293575bdc4006c6a5f7b3d16d72f7cbe6`. Last verified Pages deployment is still `f38054f` (run #46598317765); the post-#306 deployment identity is not yet verified. Do not claim `f38054f` live until its `sourceSha` / `workflowSha` are confirmed. Historical checkpoints remain in [WORK-history.md](WORK-history.md); historical PASS never transfers to a new SHA.

## Current product

- **Host / UX:** Theia 1.76 browser-only is the only online workbench. The online layout is one native Source editor group plus the persistent right-side Preview; native Outline / Problems and one Package Explorer remain host-owned. Procedure / Contract / Predicate / Schema Preview is read-only. AI Authoring uses the **AI Change Review** editor panel for proposal review / Apply; native AI Chat is a separate right-sidebar view. PR #304 is merged and removes the duplicate top launcher while preserving the sidebar Chat and stable Theia widget identity. There is no AI Workbench / Console mode switch.
- **Language:** CA-SL `connectionagent.io/v1alpha5` is the only active editing target (FROZEN / RELEASED). No old-version editing compatibility or automatic migration.
- **Default Example:** OpenAMSM Scheme C Create / Modify / Release Skills. Immutable dependencies are `mas` Owner ToolCatalog, `ca-context` Host Context Schema Bundle and `ca-client` read-only SBI Interface Package for Schema IntelliSense only; `ca-client` is not the MAS Contract root. Source pins are defined by `site/samples/v1alpha5/files.json`. The conventional `establish-pdu-session` 5GC Skill is a separate NOT_QUALIFIED fixture, not the default Example.
- **Workspace / Example:** PR #294 failure-atomic replacement, PR #303 restored Package Explorer behavior and PR #304 duplicate-launcher removal are merged. Current main is `fe562892`; last verified deployment remains `f38054f` until the post-#306 Pages identity is confirmed. PR #304 passed exact-artifact same-profile upgrade acceptance. Issue #225 stays open pending the new deployment and the user's own profile confirmation; the personal profile has not been accessed.
- **Compiler:** main integrates CA Skill Compiler v2.0.2. v2.1.0 Development Build / Verify is not integrated. `mas` and `ca-context` are not formal Interface Package Contract roots; do not synthesize manifests or substitute dependencies.
- **AI Authoring:** F1–F4 are merged / deployed. Model output remains an untrusted proposal; Apply is Host-owned and must bind the current Source revision, Compiler result and v1alpha5 Patch Engine. Native Chat does not itself authorize Apply. Runtime / 5GC qualification is not claimed.
- **Diagnostics:** LSP, Package Audit and Compiler Diagnostics retain distinct authorities. Unified Problems / Test Explorer result-boundary acceptance remains open.
- **Qualification:** Unit / IDE Host / Theia Chromium / Pages prove only their named scopes. They do not prove Compiler v2.1.0 integration, Owner / Host Admission, Runtime execution, real 5GC E2E or Production Qualification.

## Active blockers

| Area | Tracking | Exit condition |
|---|---|---|
| Product acceptance | [#279](https://github.com/odango-chan/ca-skill-studio-demo/issues/279) | Complete the current-main architecture, code, docs and exact-head acceptance audit |
| Persistent workspace | [#225](https://github.com/odango-chan/ca-skill-studio-demo/issues/225), [#239](https://github.com/odango-chan/ca-skill-studio-demo/issues/239) | Deploy the passing #304 candidate, then verify the user's existing profile; separately close OPFS EIO recovery |
| Action parity | [#237](https://github.com/odango-chan/ca-skill-studio-demo/issues/237) | Inventory contributed commands / visible actions; remove retired labels and hidden patch affordances |
| Markdown worker | [#288](https://github.com/odango-chan/ca-skill-studio-demo/issues/288) | Capture the actual worker / TreeModel stack and add a deterministic regression; a clean retry is not resolution |
| Compiler v2.1.0 | [#269](https://github.com/odango-chan/ca-skill-studio-demo/issues/269) | Refresh the Worker slice and complete generic API integration only after formal MAS / Host Context Interface Package roots exist |
| Diagnostics | [#211](https://github.com/odango-chan/ca-skill-studio-demo/issues/211) | Close Problems / Test Explorer / Compiler / Package Audit source and result-boundary acceptance |
| Operational docs | [#290](https://github.com/odango-chan/ca-skill-studio-demo/issues/290) | Align README, WORK, TRACEABILITY and historical migration labels with this main snapshot |

## Open PRs — exact current state

- [#305](https://github.com/odango-chan/ca-skill-studio-demo/pull/305) operational documentation refresh: OPEN / non-Draft / mergeable; exact-head PR Verify / Pages validation pending.
- [#276](https://github.com/odango-chan/ca-skill-studio-demo/pull/276) Compiler v2.1.0 Worker / Build / Verify: OPEN / Draft / not mergeable, stacked on the #272 request-builder work. Refresh the base and rerun exact-head gates before treating it as a candidate.

## Current guardrails

- Every code / document change links an Issue; canonical documents record changed sections, reason and author/model.
- Current Theia Preview remains read-only. Do not restore D1–D4 visual mutation or introduce a third pane.
- Keep native AI Chat in the right sidebar and AI Change Review as the separate proposal-review surface; do not restore Workbench / Console mode switching.
- Demo scope does not require production admission, signatures, Trust Registry, Runtime qualification or real 5GC E2E. Do not claim them as PASS.
- Canonical sources: [docs map](README.md), [ownership / Source authority](architecture/studio-boundaries.md), [traceability](TRACEABILITY.md), [documentation governance](DOCUMENTATION.md), [history](WORK-history.md).

## Revision record

- **2026-12-01 — Refreshed the current checkpoint against main `fe562892`.** Sections: merge / deployment identity, current AI surfaces, persistent workspace and open PRs. Reason: record #304 merge and its exact-head / same-profile PASS while keeping the post-merge Pages deployment unverified. Author: ChatGPT (GPT-6.2).
- **2026-11-26 — WORK compacted and historical snapshots moved to WORK-history.md.** Historical record retained for traceability; it is not the current state source.