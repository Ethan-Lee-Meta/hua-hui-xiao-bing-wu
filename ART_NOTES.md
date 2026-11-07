> V4：运行背景现为同尺寸 JPEG；高清母版在 art-source，原图在 assets/art-reference，均不进入发布包。换装与随机动作见 docs/换装与随机动作_V4.md。

# V3 美术与玩法独立说明

本次根据用户“棋盘数量可修改、适应手机竖屏、关卡与美术互不影响”的要求，对原来的固定棋盘方案作了结构调整。美术继续使用精细卡通冰岛：冷蓝冰海与冰壁、厚实圆润积雪、雪松、木围栏、暖色路灯、小船和木桥。

## 当前使用

- `assets/resources/island/modular-arctic.jpg`：948×1659，基于原始冰岛参考由 image_gen 生成的竖屏精细底座；中间冰面不烘焙固定行列数。在 Main.scene 以 540×945 等比显示，格线由独立表现层生成。
- `assets/resources/elements/penguins.png`：四向企鹅与动作图集；使用独立 PenguinActor 节点。
- `assets/resources/elements/igloos.png`：冰屋状态/形态图集；入住人数来自当前玩法状态，因此撤销同步恢复亮灯与住户。
- `assets/resources/elements/terrain.png`：冰块、岩石、木箱等地形与障碍外观。逻辑种类不读取图片颜色或像素。
- `assets/resources/skins/arctic.json`：存储底图内的棋盘透视四边、冰屋位置和显示比例，不存储关卡实体或解法。

资源为固定视角 2.5D 图片与节点动画。角色有待机、起滑、滑行、刹停、碰撞、入屋和睡眠等表现；当前没有新增真正的 3D 骨骼动画或可自由旋转镜头。

## 原始图片保留

`assets/art-reference/island/main-scene.png` 仍是用户提供的 1349×1166 原图，文件字节未改。`assets/scenes/OriginalArt.scene` 完整显示该图，保持比例，无玩法叠加。其哈希和路径见 `docs/original-scene-manifest.json`。

动态棋盘主场景的构图已适配竖屏，不能声称仍与原始图片逐像素一致。旧素材 `base.png`、`base-dynamic.png` 只保留用于追溯，不参与当前主场景渲染。

## 编辑规则

关卡只存网格逻辑坐标；美术只存外观与投影。修改行列数会在同一个冰面区域生成新的格线和占位锚点，不拉伸企鹅或逐关重绘背景。替换皮肤或调整灯光/图片不改变碰撞、解法与撤销。

极高密度棋盘仍需手机可读性验收。当前示例为 6–8 列、9–11 行；数据校验可容纳更大棋盘，但不代表所有极端尺寸已经通过触控和美术验收。
