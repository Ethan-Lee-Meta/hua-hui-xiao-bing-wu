# 企鹅归归岛 V9 反馈与界面 Implementation Plan

**Goal:** 每次通关有庆祝及可点击下一关的结算；提示直接作用于企鹅；首屏、转场、操作均有可见反馈；移除深色遮挡。
**Source design:** 用户本轮要求与已说明的雪岛归家庆典方向。
**Architecture:** 保留 V8 规则与 20 关数据。程序绘制雪顶按钮、星光烟花和雪纸结算卡；共用轻量呈现组件。首屏采用平台原生加载外壳，真实场景就绪后移交。运行提示使用有预算的四向依赖求解器，不做未经验证的指引。
**Technology:** Cocos Creator 3.8.8 / TypeScript / Graphics / Tween；HTML 启动页与微信 first-screen 钩子。
**Assumptions:** 名称采用企鹅归归岛；沿用游戏存档键；不增加音频、视频和大图集；微信启动实现需在真机进一步确认。

## Task 1: 冰雪 UI 与全屏海面
**Depends on:** None
**Files:** Create assets/scripts/SnowUI.ts; Modify assets/scripts/IslandStage.ts, IslandPlayground.ts.
**Steps:** 绘制分层冰面按钮、雪顶与暖金主按钮；删除深色条；扩展海面到竖屏可见区。运行 TypeScript 检查和 390×844 浏览器截图。
**Acceptance:** 主场景仍完整，长屏上下没有黑色留边；所有按钮风格一致。

## Task 2: 通关、转场与反馈
**Depends on:** 1
**Files:** Create assets/scripts/IslandCelebration.ts; Modify IslandPlayground.ts.
**Steps:** 星光上升爆开雪花、双企鹅庆祝、结算按钮；末关返回选关；关卡进入横幅；受阻/满席/撤销/配对有局部反馈。中断和重开清除计时与粒子。
**Acceptance:** 每关完成自动出现庆祝和结算，下一关只由点击触发；重复点击不重复跳关。

## Task 3: 棋盘提示
**Depends on:** 1
**Files:** Create assets/scripts/PairHintSolver.ts; Modify PuzzleSession.ts, IslandPlayground.ts; Test tests/visual-hint.test.mjs.
**Steps:** 每次点击立即求可完成的下一步，高亮企鹅并跳动；改变棋局清除提示；满席或证实死路强调撤销，不用文字提示。
**Acceptance:** 不自动移动企鹅；提示目标合法且来自完整可解路线；未知不当作无解。

## Task 4: 加载与交付
**Depends on:** 1,2,3
**Files:** Create tools/brand-builds.mjs, platform startup templates; Modify package scripts, build config; docs/audit/v9-verification.json.
**Steps:** 首屏品牌与轻量动作、真实加载进度/异常重试；构建后钩子幂等应用；双平台构建、测试、实际通关、换关、提示与撤销、存档、竖屏截图、体积检查后打包。
**Acceptance:** 新名称处处一致；加载有反馈，错误不会无限等待；微信未真机测则明确标注。

## Verification Matrix
- 庆祝与下一关: Task 2, 浏览器完整关卡与末关 -> 实际截图与状态记录。
- 非文字提示: Task 3, 自动规则交叉检验+浏览器目标高亮 -> 测试与截图。
- 无黑条按钮风格: Task 1, 长屏/标准屏 -> 截图。
- 加载及错误: Task 4, 限速与失败拦截 -> 启动截图。
- 美术/关卡独立且精简: Task 4, V8 资产和 catalog 哈希、双构建大小 -> JSON 报告。

## Completion evidence
2026-11-03: 四项任务均完成。42 项测试、20 关审计、TypeScript、双平台构建与浏览器交互验证通过。微信启动 WebGL 仅做桌面兼容模拟，未真机测试。具体证据见 docs/audit/v9-verification.json。
