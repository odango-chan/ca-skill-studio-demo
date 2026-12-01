# ConnectionAgent · SKILL Studio

**SKILL Package 的 Source-first 开发与编辑环境。** 当前唯一在线工作台是 VS Code-compatible Extension API hosted by Theia 1.76 browser-only。Studio 是编辑器和 Package authoring client，不是 Agent Runtime、5GC 控制台或 Runtime Validator。

[打开 Skill Studio 在线版](https://odango-chan.github.io/ca-skill-studio-demo/) · [当前实现与验收](docs/WORK.md) · [实施与证据追踪](docs/TRACEABILITY.md) · [开发文档地图](docs/README.md)

## 当前产品架构

- **固定工作台：** 左侧原生 Source Editor，右侧持久化 Preview Host；Outline / Problems 使用宿主原生视图，Package Explorer 组合 Skills 与 Plugin-managed Dependencies。Markdown 使用 pinned 原生 Markdown extension。不得恢复 Classic 独立工作台或第二套 Source/Preview 编辑组。
- **语言：** 当前部署实现仍是 CA-SL v1alpha5 的遗留基线；不再扩展旧版，也不提供旧版兼容或自动迁移。前向唯一目标为 CA-SL 1.6.0-only，见 [Issue #308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308)。新版编辑器尚未集成。
- **Compiler：** 当前部署实现仍使用 Compiler v2.0.2；旧 v2.1.0 Development Build 路径已被 1.6.0-only 目标取代。前向目标为 Compiler 3.0.0 API `/2`，见 [Issue #308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308)。Compiler PR #63 已合入 main，但 `/2` DTO / Manifest / Build / Verify 契约尚未正式冻结或发布；Compiler [#62](https://github.com/odango-chan/ca-skill-compiler/issues/62) 的 G0 为 5/8，Studio 尚未集成。不得把 Compiler main merge 当成正式发布。
- **内置 Example：** 当前部署的 OpenAMSM Scheme C Create / Modify / Release 示例仍是 CA-SL v1alpha5 遗留基线，依赖 immutable snapshots：`mas`、`ca-context`、`ca-client`。它不是 1.6.0 示例；新版本 Example 与正式依赖包接入属于 [Issue #308](https://github.com/odango-chan/ca-skill-studio-demo/issues/308)。
- **AI Authoring / Chat：** AI Change Review 是提案审阅与 Apply 的编辑面板；模型输出是不可信提案，必须经 Host Change Set 和 v1alpha5 Patch Engine。原生 AI Chat 位于右侧 Theia Sidebar，不是第二套 Workbench / Console 模式。模型请求、Apply 和 Compiler 权威检查见 [WORK](docs/WORK.md) 与 [AI Authoring design](docs/design/ai-procedure-authoring.md)。

## 在线演示边界

GitHub Pages 使用 browser-only Theia 与同源 Webview，适合公开示例和非敏感工作区。浏览器 OPFS 存储不等于本地磁盘、GitHub 同步或可靠备份。在线版不执行用户 Python、Skill Runtime、Agent、Provider 或真实 5GC 操作。不要在公开在线演示中打开敏感文件。

## 本地开发与验证

需要 Node.js 24。在仓库根目录：

~~~bash
npm ci
npm test
npm run test:plugin-managed
npm run typecheck
~~~

Theia Web Extension、browser-only host 和真实 Chromium 验收由 `.github/workflows/` 中对应工作流执行；构建入口及精确依赖见 `experiments/ide-host/`。

## 代码与所有权边界

- `experiments/ide-host/vscode/`：Extension、Host Adapter、Source / Preview 与编辑器集成。
- `experiments/ide-host/theia-online/`：在线 Theia 宿主与插件装配。
- `extensions/`：主题、语言资源等扩展。
- `site/`：被 Extension / Theme 复用的解析、投影、编辑策略与固定样本模块；不是独立发布的第二工作台。
- `docs/`：架构决策、当前状态、设计和验收证据。

本仓只拥有 Studio 编辑器、Source projection、Typed Source Patch、项目体验和本仓测试。Skill DSL、Compiler 语义、Host Context、Tool 契约、Runtime 执行结果及 5GC 环境状态由各自权威仓库负责。浏览器 CI / Pages PASS 不代表 Runtime、Owner、Host、Integration 或真实 5GC Qualification PASS。
