# 微信小游戏代码加固

`npm run build:wechat` 构建后会生成 `build/wechatgame/code.fortify.config.json`。手动在 Cocos Creator 构建后，请运行 `node tools/brand-builds.mjs wechatgame`。已有的加固配置不会被脚本覆盖。

配置使用微信官方[游戏深度保护](https://developers.weixin.qq.com/minigame/dev/devtools/codeprotect.html)，与开发者工具自带的「上传时进行代码保护」是不同的功能。首轮只对 `assets/main/index.js` 使用 1 级混淆和文件水印。该文件包含关卡、玩法、存档和广告逻辑。Cocos 引擎、启动和加载适配脚本不在加固列表内。先用低档检查包体、启动和真机性能，再考虑提高强度。

1. 把 `build/wechatgame` 复制到新的目录，用微信开发者工具导入副本，确认使用本项目的 AppID。
2. 在扩展商店安装官方 `codeFortify`（游戏深度保护）。打开插件面板，确认列表只有 `assets/main/index.js`，级别为低且启用水印，点击「全部加固」。
3. 确认插件报告成功，并检查目标 JS 已改变、同目录生成 `index.js.map`。保留加固前副本；不要编辑已经加固的 JS。
4. 在模拟器和手机上验证加载、关卡进入、企鹅滑行、提示与撤销、装扮、存档和声音，检查包体与启动表现；确认后再上传新开发版本，首次发布建议走灰度。

Cocos 的 `sourceMaps` 仍关闭。微信加固生成的 `.js.map` 是另一份映射：按官方说明，上传提审时保留在对应 JS 旁边，线上不会下发到客户端。不要把映射提交到 GitHub 或对外分发。若改用官方 CLI，把 `id_rsa.conf` 放在小游戏目录之外，并使用独立的输出目录。
