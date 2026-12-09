本拓展原作者@inkfoxxxx，原帖https://discord.com/channels/1291925535324110879/1415255443017699329/1415255443017699329 二改不保留任何权利，一切以原作者为准。 请注意，本拓展存在破坏性更新，无法与原拓展兼容，请选一使用。 具体更新细则请查看dc资源贴。

## 2.8.14 · TT 适配

保留原作者 inkfoxxxx 与二改来源 [cone97218-alt/theme-manage](https://github.com/cone97218-alt/theme-manage)。

- 窄抽屉优先完整显示主题名称，长名可折行；标签和操作自动换行，无需悬停。
- 保留 TauriTavern 2.5.1 原生聊天主题绑定，不拦截它的切聊事件；主题切换只派发一次原生事件。
- 主题列表在尾部进入可见范围时再追加，不再逐次监听滚动并测量抽屉；扩展静态脚本按版本缓存。

开发验证：`node verify-modules.js`；具备 Playwright 与 Edge 时可运行 `node tests/tt-browser.cjs`（隔离 TT / ST 控件与接口夹具）。
