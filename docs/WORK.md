# Skill Studio 当前工作状态

**Snapshot:** 2026-12-01 · **Current main:** `fe56289293575bdc4006c6a5f7b3d16d72f7cbe6`
**Deployment:** Pages run [#46600617640](https://github.com/odango-chan/ca-skill-studio-demo/actions/runs/46600617640) deployed `fe56289293575bdc4006c6a5f7b3d16d72f7cbe6`; `sourceSha` = `workflowSha` = `fe562892`, artifact `15464245562`, default host `theia-browser-only`, Classic not published. Historical checkpoints remain in [WORK-history.md](WORK-history.md); historical PASS never transfers to a new SHA.

## Current product

- **Host / UX:** Theia 1.76 browser-only is the only online workbench. The online layout is one native Source editor group plus the persistent right-side Preview; native Outline / Problems and one Package Explorer remain host-owned. Procedure / Contract / Predicate / Schema Preview is read-only. AI Authoring uses the **AI Change Review** editor panel for proposal review / Apply; native AI Chat is a separate right-sidebar view. PR #304 is merged and removes the duplicate top launcher while preserving the sidebar Chat and stable Theia widget identity. There is no AI Workbench / Console mode switch.
- **Language:** 当前部署实现仍以 CA-SL v1alpha5 为遗留基线；不再扩展旧版，也不提供旧版兼容或自动迁移。前向唯一目标为 CA-SL 1.6.0-only（[#308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308)）；新版语言链路尚未集成。
- **Default Example:** 当前部署的 OpenAMSM Scheme C Create / Modify / Release 三个 Skill 仍是 v1alpha5 遗留示例，固定 `mas` Owner ToolCatalog、`ca-context` Host Context Schema Bundle、`ca-client` 只读 SBI Schema IntelliSense snapshots。它们不是 1.6.0 正式包；新 Example / 依赖包属于 #308。 The conventional `establish-pdu-session` 5GC Skill is a separate NOT_QUALIFIED fixture, not the default Example.
- **Workspace / Example:** #294 failure-atomic replacement、#303 Package Explorer restore、#304 Chat launcher removal、#306 upgrade-harness baseline fix 均已合入。main / live Pages 为 `fe562892`（#46600617640）。PR #304 的旧部署 → 候选同 Profile 验收 PASS。PR #307 的 run #46602847048 在 previous-artifact 阶段因其 head 未包含 #306 的 no-launcher 修正而失败，尚未执行 candidate restore；不能据此判定产品回归。#225 保持 OPEN，需在同步基线后重跑并等待用户自己的 Profile 确认；个人 Profile 未访问。
- **Compiler:** 当前部署代码仍是 v1alpha5 / Compiler v2.0.2 遗留实现。旧 v2.1.0 路径（#269 / #276）已 superseded。前向目标为 CA-SL 1.6.0-only / Compiler 3.0.0 API `/2`（#308）；Compiler main `f14ab483` 虽已合入 PR #63，但官方 `/2` DTO / Manifest / Build / Verify 尚未冻结/发布，Compiler #62 G0 5/8、整体 NOT PASS。Studio 不得提前集成或声称支持。
- **AI Authoring:** F1–F4 are merged / deployed. Model output remains an untrusted proposal; Apply is Host-owned and must bind the current Source revision, Compiler result and v1alpha5 Patch Engine. Native Chat does not itself authorize Apply. Runtime / 5GC qualification is not claimed.
- **Diagnostics:** LSP, Package Audit and Compiler Diagnostics retain distinct authorities. Unified Problems / Test Explorer result-boundary acceptance remains open.
- **Qualification:** Unit / IDE Host / Theia Chromium / Pages prove only their named scopes. They do not prove Compiler 3.0.0 API `/2` integration, Owner / Host Admission, Runtime execution, real 5GC E2E or Production Qualification.

## Active blockers

| Area | Tracking | Exit condition |
|---|---|---|
| Product acceptance | [#279](https://github.com/odango-chan/ca-skill-studio-demo/issues/279) | Complete the current-main architecture, code, docs and exact-head acceptance audit |
| Persistent workspace | [#225](https://github.com/odango-chan/ca-skill-studio-demo/issues/225), [#239](https://github.com/odango-chan/ca-skill-studio-demo/issues/239) | 用修正后的 #306 harness 完成当前 main → candidate 的 exact-artifact same-profile upgrade，再由用户确认自己的现有 Profile；另行关闭 OPFS EIO recovery |
| Action parity | [#237](https://github.com/odango-chan/ca-skill-studio-demo/issues/237) | Inventory contributed commands / visible actions; remove retired labels and hidden patch affordances |
| Markdown worker | [#288](https://github.com/odango-chan/ca-skill-studio-demo/issues/288) | Capture the actual worker / TreeModel stack and add a deterministic regression; a clean retry is not resolution |
| CA-SL 1.6.0 / Compiler 3.0.0 `/2` | [#308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308) | 等待 Compiler G0 PASS 与正式 `/2` 契约/包发布，再迁移到 1.6.0-only；不保留 v1alpha5 兼容路径 |
| Diagnostics | [#211](https://github.com/odango-chan/ca-skill-studio-demo/issues/211) | Close Problems / Test Explorer / Compiler / Package Audit source and result-boundary acceptance |
| Operational docs | [#290](https://github.com/odango-chan/ca-skill-studio-demo/issues/290) | Align README, WORK, TRACEABILITY and historical migration labels with this main snapshot |

## Open PRs — exact current state

- [#307](https://github.com/odango-chan/ca-skill-studio-demo/pull/307) operational documentation refresh: OPEN / non-Draft / mergeable; branch now includes #306's harness correction, and exact-head reruns are in progress.

## Current guardrails

- Every code / document change links an Issue; canonical documents record changed sections, reason and author/model.
- Current Theia Preview remains read-only. Do not restore D1–D4 visual mutation or introduce a third pane.
- Keep native AI Chat in the right sidebar and AI Change Review as the separate proposal-review surface; do not restore Workbench / Console mode switching.
- Demo scope does not require production admission, signatures, Trust Registry, Runtime qualification or real 5GC E2E. Do not claim them as PASS.
- Canonical sources: [docs map](README.md), [ownership / Source authority](architecture/studio-boundaries.md), [traceability](TRACEABILITY.md), [documentation governance](DOCUMENTATION.md), [history](WORK-history.md).

## Revision record

- **2026-12-01 — Refreshed the current checkpoint against deployed main `fe562892`.** Sections: merge / deployment identity, AI surfaces, persistent workspace, Compiler direction and open PRs. Reason: record #306, exact Pages deployment #46600617640, the #225 harness-only failure, and the new 1.6.0-only migration issue #308. Author: ChatGPT (GPT-6.2).
- **2026-11-26 — WORK compacted and historical snapshots moved to WORK-history.md.** Historical record retained for traceability; it is not the current state source.