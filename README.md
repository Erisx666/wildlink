# 野外来客 · WildLink

**留一点光，感知彼此。**  
A little light, carrying the memory of a distant life.

[打开艺术小窗](https://erisx666.github.io/wildlink/) · [下载 Mac 微光桌宠](https://erisx666.github.io/wildlink/wildlink-macos.zip) · [AI Skill](skills/wildlink/SKILL.md)

「遥远又亲密」发起的开源动物旅程创作样本。一束透明的微光持续振翅飞行，翼尖留下短暂光痕；旅程里的湿地、海洋、森林与草地，成为身边的青、蓝、绿与金。没有眼睛、表情或物种拟真，形态与光的流动均为艺术表达。

## 先体验

[试玩鼠标牵引的鸟浪小样](https://erisx666.github.io/wildlink/murmuration.html) · [下载离线鸟浪](https://erisx666.github.io/wildlink/murmuration-study.html)

这是独立的视觉试样：疏朗粒子、流动群形、鼠标或触屏牵引与三种光色。群形是艺术模拟，不还原真实鸟群位置。开源改编与许可见 [third-party](third-party/README.md)。

网页里点一下光，或选择底部的环境，即可试验颜色如何缓慢抵达。点「安静停留」暂停流动。右上角可切换独自飞行或六只鸟同行。鸟群有远近大小与不同的振翅节拍。页面遵循系统的减弱动画设置。

Mac 用户下载 ZIP，解压后双击「野外来客·微光.app」。它直接浮在桌面右下方，无边框、无背景框；拖动微光移动位置，点一下换一处环境。菜单栏的 ✦ 提供独飞／鸟群、清晰轮廓、暂停、换色、收起、复位、来源说明和退出。大部分空白区域允许点击穿透。程序使用系统 WebKit，不需要 Node 或本地服务器。

**当前下载包适用于 Apple Silicon Mac。Mac 包为临时签名的试用构建，尚未通过 Apple 公证，首次打开可能受系统限制。**面向大众的一步安装还需要开发者签名、公证和首次安装验证。Windows/Linux 当前可使用网页或下载离线 HTML，尚无透明原生桌面版。

网页的「让它留在桌面」也提供离线 HTML：双击即可在浏览器打开；它与透明原生桌宠是两个不同入口。

内置白鹳「小满」与五站旅程均为**原创模拟示范，不是实时动物信号**。光的聚散不表示动物的真实呼吸、心跳或情绪。当前环境需要手动切换；尚未连接品牌后台、Movebank 或自动地表识别服务。

## 开发

Node.js 20+，无第三方运行依赖。

```sh
npm run dev          # 本机预览 http://127.0.0.1:4175
npm run check        # 语法、数据/几何测试、离线构建
npm run build        # dist/ 静态站与单文件 HTML
npm run build:macos  # macOS + Apple Command Line Tools，生成透明桌宠和 ZIP
npm run desktop     # 运行本机构建的桌宠
```

原创 WebGL2 光场在 `light-renderer.js`；不支持 WebGL2 时提供 Canvas 2D 降级效果。桌面版默认开启「清晰轮廓」：保留光丝，增加形状内的柔暗衬边与更实的光核，在浅色与花背景上提高可见性；不读取屏幕或壁纸，也不增加背景卡片。深色桌面可通过菜单关闭清晰轮廓。偏好保存在本机，离线导出也保留选择。

渲染以约 30 fps 为上限，暂停稳定后停止，收起与系统休眠时停止绘制。没有 CDN、网络字体、分析统计或外部素材。具体视觉研究见 [光场设计说明](docs/light-study.md)。

## 接入动物旅程

点「这束光，来自哪里」，导入旅程 JSON。文件只在本机读取，最大 5 MB、10,000 站；导入失败保留原旅程。查看 [数据格式](docs/data-format.md) 和 `journey-example.json`。

- 区分 `simulation`、`gps` 与 `observation`；观察序列不能冒充同一个体。
- 历史记录以回放呈现，保留记录时间与来源许可，不称作实时定位。
- 环境没有地表分类证据时保留 `unknown`，不凭地名或 AI 直觉猜地形。
- 精确坐标不进入公共信号，导出的离线文件也会去除坐标。分享前仍应人工检查敏感地点名称。
- 导入不代表独立核验数据权利、记录真实性或环境准确性。

## 做成自己的作品

```js
window.addEventListener('wildlink:signal', ({ detail }) => {
  const color = detail.appearance.color
  // 将环境颜色接到画框、壁纸、织物或灯光适配器。
})
```

`window.wildlink.current()` 获取当前信号。同源页面用 `BroadcastChannel('wildlink')` 接收，以 `{ type: 'wildlink:request' }` 请求当前状态；[极简接收器](examples/colour-window.html) 可直接体验。离线文件跨页通道可能被浏览器文件源隔离。

独立的 [engine.js](engine.js) 可在 Node、网页或适配器中复用。给 AI 阅读 [WildLink Skill](skills/wildlink/SKILL.md)，再说「把这段动物旅程变成我的作品」。**灯的开关、亮度和使用时段由人决定，自然提供颜色。**本版不控制实体灯。

欢迎贡献光的画法、旅程配色、织物图样、经授权的数据适配器和易用性改进。附上运行入口、截图和数据许可，见 [共创约定](CONTRIBUTING.md)。

代码、文案与原创程序画面采用 [MIT](LICENSE)；内置模拟数据采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。第三方数据保留自身许可。品牌名称和标识不意味着官方背书。

## English

WildLink turns an animal journey into an abstract presence: a continuously flying light with fading wing trails. Wetlands, oceans, forests and grasslands become colours nearby.

- [Try it in a browser](https://erisx666.github.io/wildlink/), save a standalone HTML, or try the transparent macOS companion for Apple Silicon. Toggle one bird or a flock of six; a clear-contour mode improves contrast over busy desktops. The Mac build is ad-hoc signed and **not notarized**. Other platforms currently use the browser experience.
- The included stork and route are **fictional, simulated examples**, visibly disclosed. No live tracking, automatic habitat classification or physical light control is connected.
- Original procedural WebGL2 art, Canvas fallback, reduced-motion support and no runtime dependencies.
- Import authorized journey JSON; preserve provenance, timestamps and uncertainty. Public signals and exported companions exclude precise coordinates.
- Extend `engine.js`, subscribe to `wildlink:signal`, or use the [AI Skill](skills/wildlink/SKILL.md). Contributions should include a runnable example and data rights.
