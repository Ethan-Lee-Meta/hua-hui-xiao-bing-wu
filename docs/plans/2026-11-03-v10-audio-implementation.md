# 企鹅归归岛 V10 音效 Implementation Plan

**Goal:** 主要 UI、滑行/碰撞/接应/回家、38 类小动作、通关烟花与结算均有轻松音效，支持静音与前后台管理，微信导出保持 4 MB 以内。
**Source design:** 用户要求按游戏视觉配轻松愉悦、有趣味的音效；本轮采用软木琴、暖铃、冰面轻沙声与短企鹅啾声。
**Architecture:** 离线原创合成音效并压缩为单声道 MP3；Cocos AudioSource 管理持久声音偏好、优先级、并发、随机变体与生命周期；不改变关卡状态。
**Technology:** Cocos Creator 3.8.8, TypeScript, Python 标准库合成, FFmpeg MP3 编码。
**Assumptions:** 默认音效开启但等首次触摸解锁；启动加载时不强行自动播放；不加入持续背景音乐；所有小动作有映射但低优先级声音按频率调度。

## Task 1: 原创音色与试听
**Depends on:** None
**Files:** Create tools/make-sounds.py, assets/resources/audio/*.mp3, docs/audit/v10-audio-manifest.json.
**Steps:** 合成按钮、冰滑、落座、配对、暖屋、提醒、单体/双体动作、庆祝旋律等变体；限制峰值和淡入淡出，压缩并生成试听合辑。
**Acceptance:** 文件可解码、无削波；声音内容有类别区别；音效资源小于 300 KB。

## Task 2: 音效调度与开关
**Depends on:** 1
**Files:** Create assets/scripts/AudioPolicy.ts, GameAudio.ts; Modify settings/v2/packages/engine.json, tsconfig.puzzle.json; Test tests/audio-policy.test.mjs.
**Steps:** 启用引擎 audio；建立可停止的声道池、滑行循环、冷却/优先级/变体选择；静音保存、切后台全部停止、迟到加载不能重放旧事件。
**Acceptance:** 静音与暂停不出声；高优先级音效不被随机动作盖住；并发有上限。

## Task 3: 动作对应
**Depends on:** 2
**Files:** Modify SnowUI.ts, IslandPlayground.ts, IslandCelebration.ts.
**Steps:** 接入按钮与装扮、冰屋、出发/滑行/刹停/接应/配对、金圈提示、满席、撤销、重开、所有人格动作；庆祝升空/绽放与卡片出现按动画时间触发。
**Acceptance:** 视觉时机与声音事件相符，切关和撤销不遗留滑行/烟花声，声音不改变游戏逻辑。

## Task 4: 验证与交付
**Depends on:** 1,2,3
**Files:** docs/音效设计_V10.md, docs/audit/v10-verification.json, README_使用说明.md.
**Steps:** 逻辑测试、音频解码/峰值审计、浏览器实际触摸与静音存档、前后台/撤销/通关验证；双平台构建、包体审计、精简 ZIP 与试听文件。
**Acceptance:** 浏览器有真实音源播放记录与开关验证；明确微信真机未测；图片与关卡哈希不变；交付可用。

## Verification Matrix
- 音效覆盖 -> Task 1/3 -> 事件表、所有 38 动作映射断言。
- 轻松且不吵 -> Task 1/2 -> 峰值与 RMS、并发/冷却测试、试听。
- 静音与后台 -> Task 2/4 -> 持久存储与播放日志。
- 精简及不改玩法 -> Task 4 -> 目录体积、原图/关卡 hash、回归测试。

## Completion evidence
2026-11-03: 已生成并接入 41 个音效，49 项测试、TypeScript、关卡审计、浏览器音源/开关/前后台/通关验证通过；网页和微信构建成功，微信约 3.311 MB。微信真机音频仍待验证。
