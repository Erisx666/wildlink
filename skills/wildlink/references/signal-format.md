# WildLink 1.0

旅程含 `version: '1.0'`、`id`、`name`、`species`、`source` 与按时间递增的 `points`。

`source` 含：

- `type`: `simulation` / `gps` / `observation`。
- `title`: 来源名；`license`: 原始数据许可；`attribution`: 作者／机构。
- `url`: HTTPS 来源链接或 `null`。

每个站点含不同的 `id`、带时区的 ISO 8601 `timestamp`、`place`、`habitat`、`daylight`、`note` 与 `environmentBasis`。

`habitat`: `wetland` / `ocean` / `forest` / `grassland` / `unknown`；未识别或未提供依据时为 `unknown`。

`daylight`: `day` / `dusk` / `night`。`environmentBasis` 写明环境判断来源／产品版本，模拟为 `authored-demo`。

信号示例：

```json
{
  "version": "1.0",
  "eventId": "demo:sea",
  "journeyId": "demo",
  "subject": { "name": "小满", "species": "白鹳", "scope": "fictional" },
  "source": { "type": "simulation", "title": "原创示范", "license": "CC0-1.0", "attribution": "WildLink contributors", "url": null },
  "mode": "simulation",
  "observedAt": "2026-09-02T09:00:00Z",
  "publishedAt": "2026-12-03T08:00:00Z",
  "environment": { "habitat": "ocean", "daylight": "day", "basis": "authored-demo" },
  "appearance": { "color": "#6e9ec0" },
  "place": "示范海面",
  "location": { "precision": "withheld" }
}
```

真实记录的 `mode` 为 `replay`，个体 `scope` 为 `individual`，观察序列为 `observation-series`。使用 `eventId` 去重，不用信号收到的时间替代动物被记录的时间。

页面内示例：

```js
const show = (signal) => {
  document.querySelector('.my-creation').style.setProperty('--animal-color', signal.appearance.color)
}
window.addEventListener('wildlink:signal', ({ detail }) => show(detail))
if (window.wildlink) show(window.wildlink.current())
```

颜色是可以修改的艺术映射，不是生物传感器测量。保留数据许可；处理未知环境和停止更新的状态。
