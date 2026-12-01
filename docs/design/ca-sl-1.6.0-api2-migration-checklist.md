# CA-SL 1.6.0 / Compiler API `/2` 迁移清单（只读准备，未授权迁移）

> 状态：**READ-ONLY PREPARATION / NO MIGRATION AUTHORIZED / NOT STARTED**。
> 本文只做文件级盘点与映射，不改代码、不建迁移分支、不宣称 READY。
> 治理前提（Studio Issue [#308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308)）：必须先等正式 G0 契约输入（Compiler `/2` 冻结/发布）；在此之前 Studio 只做只读盘点。
> 基线：Studio `main` `fe56289293575bdc4006c6a5f7b3d16d72f7cbe6`（2026-12-01 盘点快照）。
> 上游状态：Compiler `/2` 为 **FREEZE_CANDIDATE**（无 Release）；Publisher `/2` 原生输出已合并未发布；SR-031 未发布；Runtime consumer 为 candidate 未接线。**wait 条件仍成立。**

## 1. 目标形态（迁移完成后）

| 维度 | 目标 |
|---|---|
| 语言目标 | `connectionagent.io/v1.6.0` only（无 v1alpha4/v1alpha5 兼容、无双轨解析） |
| Compiler 输入 | `connectionagent.io/compiler-build-request/2` / `build-result/2` / `dependency-inspection/2` |
| 依赖包 | `connectionagent.io/interface-package/2`（`publisher{id,kind}`、`capability`/`callable`/`schema` exports、`files[]{path}` 无 digest、Schema-only 规则） |
| Artifact | `connectionagent.io/compiler-artifact/2`（无 digest；`contextBindings[]`/`requestSchema` 描述符按冻结结论消费） |
| Compiler 来源 | 公开仓 `ca-skill-compiler` 的 **pinned commit** 构建 `skillc2-wasm`（无 Release 时）；有 Release 后改 pin tag |
| 凭据 | 删除 `CA_SKILL_COMPILER_READ_TOKEN` 依赖（Compiler 仓现已 public） |

## 2. 机械层（常量/依赖/构建，风险低）

| # | 文件/位置 | 当前 | `/2` 目标 |
|---|---|---|---|
| M1 | `authoring/core/change-set.mjs` | `languageTarget !== "connectionagent.io/v1alpha5"` 拒绝 | `connectionagent.io/v1.6.0` |
| M2 | `authoring/core/context-pack.mjs` | 仅接受 v1alpha5（`unsupported_language_target`） | v1.6.0；Context Pack 形状按 1.6.0 契约重写 |
| M3 | `authoring/core/procedure-agent.mjs` | 提示词硬编码 v1alpha5 子集/Wait 语义 | 1.6.0 语义提示词（不做兼容提示） |
| M4 | `authoring/core/v1alpha5-patch-engine.mjs` | `ca-studio.v1alpha5-semantic-patch/v1`、`languageTarget` 校验 | 新建 1.6.0 semantic patch engine；旧文件删除或归档 |
| M5 | `authoring/core/review-presentation.mjs` | `compilerVersion` 透传（fixture 仍 `v2.0.2`） | Compiler `3.0.0` 展示与来源 |
| M6 | `experiments/ide-host/vscode/src/compiler-request.mjs` | v1alpha1 BuildRequest | `compiler-build-request/2` |
| M7 | `experiments/ide-host/vscode/src/compiler-development-request.mjs` | Development v1alpha1 请求 | 删除（/2 无 Development 轨） |
| M8 | `experiments/ide-host/vscode/src/compiler-result-gate.mjs` | BuildResult v1alpha1 校验 | `build-result/2` 校验 |
| M9 | `experiments/ide-host/vscode/src/compiler-client.mjs` / `compiler-node-worker.mjs` / `compiler-worker.js` | Worker 协议 + wasm 装入 | 协议按 `/2` API 身份；WASM 构建改 pinned `skillc2-wasm` |
| M10 | `language/contracts/source/*`（v1alpha4/v1alpha5 规范） | 冻结旧语言规范副本 | 换为 CA-SL 1.6.0 规范源（ca-skills 发布）+ 语言服务适配 |
| M11 | `language/core/{index,source,types}.ts`、`language/lsp/**` | v1alpha5 解析/诊断 | 1.6.0 AST/诊断 |
| M12 | `.github/workflows/{pages,pr-verify,ide-host-spike,theia-*,e4-windows-fixture}.yml` | 检出 Compiler **v1.0.0 tag**（私有仓 + token）构建 `skillc-wasm` | 检出 public pinned commit 构建 `skillc2-wasm`；删除 read token |
| M13 | `scripts/verify-published-interface-zip.mjs` | 硬编码 released v1alpha1/v1alpha5/1.1.0 ZIP SHA-256 与 catalog 计数 | 改为 `/2` Interface Package 校验（无 digest；按 export 身份/pointer） |

## 3. 语义层（工作量大，必须在契约冻结后设计）

| # | 文件/位置 | 当前 | 需重写点 |
|---|---|---|---|
| S1 | `experiments/ide-host/vscode/src/interface-package-zip.mjs`、`interface-release-acquisition.mjs`、`dependency-snapshot.mjs`、`dependency-service.mjs`、`dependency-integration.mjs`、`dependency-catalog-projection.mjs`、`acquisition-transports.mjs` | 读取 v1alpha1 包（catalog 文件 + `files[].sha256`） | `/2`：manifest 解码、`publisher{id,kind}` 校验、capability/callable 一对一、`files[]{path}` 无 digest、Schema-only + `pointer` |
| S2 | `interface-schema-completion.mjs`、`language/schema-argument-completions.mjs`、`schema-value-path-completions.mjs` | 基于 catalog/Schema 的补全 | 基于 `/2` Schema export（dialect/pointer）重投影 |
| S3 | `experiments/ide-host/vscode/src/compiler-integration.mjs`（30 KB） | Check/Build/Inspect 编排 + v1alpha5 门禁 | `/2` 三命令与 Diagnostic 发布；删除"v1alpha5 blocked"逻辑 |
| S4 | `package-overview.mjs`、`package-snapshot.mjs`、`package-diagnostic-testing.mjs`、`package-language-lifecycle.mjs` | 包结构/快照/诊断 | `/2` 包与 Artifact 结构（含 `requestSchema` descriptor 展示） |
| S5 | `authoring/core/{gateway-client,model-proposal,proposal-history}.mjs` | AI 提案基于 v1alpha5 ChangeSet | 1.6.0 ChangeSet/Patch 语义 |
| S6 | `sample-loader.mjs`（60 KB，大量 v1alpha5 fixture） | v1alpha5 示例 | 1.6.0 示例与 `/2` 依赖包 fixture |

## 4. 测试与验收（迁移完成后必须）

| 层 | 现状 | `/2` 要求 |
|---|---|---|
| Unit | `tests/interface-package-{zip,explorer}.test.mjs`、`tests/schema-argument-completion.test.mjs`、`authoring/core/tests/*`（v1alpha5） | 新增 `/2` 包解码/校验/补全负例；删除 v1alpha5 双轨测试 |
| Integration | `scripts/verify-published-interface-zip.mjs`（真实 Release ZIP） | 改为 `/2` 真实包（Publisher release 后）；无真实包时 NOT_RUN，不得 PASS |
| E2E | `tests/test:e2:native`、`test:authoring-core`、Theia/Pages workflows | 用 `/2` pinned Compiler + `/2` Provider/Owner 包跑 Check→Build→Artifact 浏览 |
| 跨仓 | — | 消费 Compiler 官方 `/2` 契约 + Publisher `/2` 包（本仓 CI 检出 pinned 公开仓，不需 token） |

## 5. 迁移顺序建议（解除阻塞后）

1. 契约冻结确认 + 上游发布/固定 pin 取得；
2. M1–M13 机械层（常量、DTO、worker、CI pin、token 清理），保持功能等价；
3. S1–S3 依赖包/Compiler 集成（先导入 `/2` 包 + Check/Build，再接 Inspect/补全）；
4. S4–S6 包结构/AI authoring 语义与示例；
5. 全量测试（单测 + E2E + CI）与独立复评；任何"编译通过"不得替代真实导入/Check/Build 证据。

## 6. 明确不声称

- 本文件不是迁移启动、不是设计批准、不改变 Studio Issue #308 的 wait 条件；
- 未修改任何文件；未声称 Studio 支持 CA-SL 1.6.0 / Compiler `/2`。
