# V6 精简版装扮与互动修复

**Goal:** 修正四种装扮、删除冗余文案、增加可见互动、点击切换冰屋，保持原冰面与小包体。
**Source design:** 用户本轮清单及 V5 Lean 附件。
**Architecture:** 复用现有图集与程序动画，玩法状态和外观偏好分离。
**Technology:** Cocos Creator 3.8.8 / TypeScript / localStorage。
**Assumptions:** 三个已有冰屋造型即循环切换内容；保留提示按钮主动反馈。

## Task 1 配件与文字
修正 PenguinActor / CostumeAtlasData 的裁切与四方向站立、趴滑挂点；初始化 Expression 为空。修改 IslandPlayground 按钮样式及文案。
验收：运行时逐个检查七套装扮、四方向和滑行；无 label；两条指定文案消失。

## Task 2 动作
扩展 PenguinPersonality 和 PenguinActor 至 16 单体、12 双体、10 碰撞动作；提高调度频率，优先照顾长期未互动的邻居，限制同时动画角色数。
验收：种子化调度测试覆盖邻接、冷却、暂停、去重、逻辑状态不变；运行棋盘可见互动。

## Task 3 冰屋
每方向独立循环 3 种造型，持久化；重绘、撤销、通关不覆盖选择。
验收：真实点击循环、切换关卡、刷新保留；游戏状态不变。

## Task 4 导出与体积
运行规则测试及 Creator 的 Web/微信构建；与相同引擎构建的 V5 输入比较。核对全部图片和关卡哈希。
验收：移动竖屏运行截图、构建成功、体积报告及 ZIP；不声称真机或发布验证。
