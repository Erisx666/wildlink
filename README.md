# 野外来客 · WildLink

**留一扇窗，给远方的它。**  
Let a distant animal's journey become part of your everyday life.

**[立即打开 · Play now](https://erisx666.github.io/wildlink/)** · [离线小伙伴](https://erisx666.github.io/wildlink/wildlink-companion.html) · [AI Skill](skills/wildlink/SKILL.md)

野外来客是「遥远又亲密」发起的开源动物旅程创作样本。同一段旅程，可以成为桌边的小动物、屏幕里的一点光，或一张旅程明信片。你也可以把它接到自己的作品上。

## 我只想玩一下

1. 打开体验网页，点小鸟摸摸头，或点「去下一站」。
2. 点「让它成为我的小伙伴」，起一个名字，选桌宠、氛围光或明信片。
3. 点「下载到电脑」，双击下载的 HTML 文件就能离线陪伴。不用注册，不用装 Node，不用买硬件。

第一版的白鹳「小满」和五站旅程均为**原创模拟示范**，不是真实定位。网页一直显示这个区别。自动播放默认关闭；主动播放后每 9 秒一站，走到终点会停下。

## 在自己的电脑运行

开发才需要 Node.js 20 或更新版本；没有第三方运行依赖。

```sh
npm run dev
```

打开终端显示的 `http://127.0.0.1:4175`。服务仅监听本机。

```sh
npm run check   # 语法、数据引擎测试、离线构建
npm run build   # 生成 dist/，可直接部署到静态网站
```

改动源码后重新构建，刷新页面即可。`dist/wildlink-companion.html` 是自包含的离线文件，没有 CDN、外部图片或网络字体。

## Mac 桌面小窗

在安装了 Apple Command Line Tools 的 Mac 上：

```sh
npm run build:macos
```

双击 `dist/野外来客.app`。它使用系统 WebKit，包含完整离线页面，不需要本地服务。菜单「陪伴 → 小窗置顶」可取消置顶，关闭最后一个窗口即可退出。当前为本机构建、临时签名版本，**尚未经过 Apple 公证**；面向大众分发前需要完成签名、公证和首次安装验证。跨平台入口仍是网页和离线 HTML。

## 接入自己的动物数据

在「让它成为我的小伙伴 → 我有自己的动物数据」导入旅程 JSON。

- 文件只在本机处理，最大 5 MB、10,000 站；导入失败保留原旅程。
- 支持 `simulation`（模拟）、`gps`（提供者声明的个体记录）、`observation`（群体／观察序列）。
- 真实数据按历史记录回放，不能冒充实时定位；群体观察不能冒充同一个体。
- 环境没有依据时显示「未知」，不会根据地点名或文字猜测地形。
- 精确坐标不进入信号，下载的陪伴文件也会去除精确坐标。文字中的敏感地点仍须由提供者脱敏。
- **导入功能不会自动核验数据权利或地形准确性。**真实数据保留其自身的许可和署名。

下载页面里的示范 JSON，或查看 [数据格式](docs/data-format.md)。本版尚未连接品牌后台、Movebank 实时接口或地表分类服务。

## 做成自己的作品

在页面内订阅信号：

```js
window.addEventListener('wildlink:signal', ({ detail }) => {
  const { habitat, daylight } = detail.environment
  const color = detail.appearance.color
  // 用 color 改变你的画框、角色或灯光配色。
  // 这些是作品的表达规则，不代表动物的情绪或生理状态。
})
```

通过 `window.wildlink.current()` 获取当前信号。同源页面还可用 `BroadcastChannel('wildlink')` 接收；打开 [极简信号接收器](examples/colour-window.html)，然后在主窗口切换旅程。它会请求当前状态，无需等待下一站。

独立引擎 [engine.js](engine.js) 没有浏览器或框架依赖，可在 Node、网页或适配器中复用。给 AI 阅读 [WildLink Skill](skills/wildlink/SKILL.md)，再告诉它：「把这段动物旅程变成我的作品。」

**灯的开关由人决定，自然只提供颜色。**屏幕氛围光不会控制家里的灯；没有真实传感器时，不把动画节奏称为动物心跳、呼吸或情绪。

## 全球共创，从一个小作品开始

欢迎贡献：新的角色画法、一个环境到颜色的配方、一张可打印的织物图样、一个经授权的数据适配器，或对「奶奶也看得懂」的体验改进。请先阅读 [共创约定](CONTRIBUTING.md)。作品应附上截图、运行方法和数据来源，让下一位也能接着做。

代码、文案和原创 SVG/CSS 画面采用 [MIT](LICENSE)；内置原创示范数据采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。品牌名称和标识不意味着第三方作品得到官方背书。第三方数据不自动变成 MIT/CC0。

## English

WildLink is an open-source starting point for turning animal journeys into everyday companions: a little bird, an ambient screen light, a postcard, or your own creation.

- No account, hardware, package installation, external assets or analytics required to use the single-file HTML companion.
- The first companion is a **fictional stork on a simulated route**, visibly labeled. GPS and observation imports are replayed, never presented as live tracking.
- `npm run dev` starts a local preview; `npm run check` validates and builds; `npm run build` produces a static site and standalone HTML.
- A small native macOS wrapper is available via `npm run build:macos`; it is locally signed, not notarized for public distribution.
- Extend the plain JavaScript signal engine, listen for `wildlink:signal`, or use the [AI Skill](skills/wildlink/SKILL.md).
- Preserve source licenses, credits, measurement timestamps and uncertainty. Public signals and exported companions exclude precise coordinates. Review sensitive place names before sharing.

**One journey. Many little worlds.**
