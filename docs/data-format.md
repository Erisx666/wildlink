# WildLink 1.0 数据与信号

## 旅程文件

下载界面的示范 JSON 为完整可导入样例。最少需要两个站点，按记录时间严格递增。

```json
{
  "version": "1.0",
  "id": "my-demo",
  "name": "小满",
  "species": "白鹳",
  "source": {
    "type": "simulation",
    "title": "我创作的示范旅程",
    "license": "CC0-1.0",
    "attribution": "Your name",
    "url": null
  },
  "points": [
    {
      "id": "one",
      "timestamp": "2026-09-01T06:00:00Z",
      "place": "示范湿地",
      "habitat": "wetland",
      "daylight": "day",
      "note": "在浅水边，停一小会儿。",
      "environmentBasis": "authored-demo"
    },
    {
      "id": "two",
      "timestamp": "2026-09-02T09:00:00Z",
      "place": "示范海面",
      "habitat": "ocean",
      "daylight": "day",
      "note": "把远方的一点蓝，分给你。",
      "environmentBasis": "authored-demo"
    }
  ]
}
```

| 字段 | 约定 |
| --- | --- |
| `source.type` | `simulation` 模拟；`gps` 提供者声明的个体定位；`observation` 观察序列，未必同一个体 |
| `source.license` | 原始数据真实许可，不能由导入者随意改写 |
| `source.attribution` | 数据作者／机构，必须保留 |
| `source.url` | 原始来源 HTTPS 链接或 `null` |
| `timestamp` | ISO 8601，包含 `Z` 或明确时区；这是记录时间，不是下载时间 |
| `habitat` | `wetland` / `ocean` / `forest` / `grassland` / `unknown` |
| `daylight` | `day` / `dusk` / `night`，由数据提供者标注，不从设备本地时间猜测 |
| `environmentBasis` | 模拟为 `authored-demo`；真实数据写明分类产品、年份、版本或人工核验来源。空缺时降为 `unknown` |
| `latitude`, `longitude` | 可选、成对、有限数字，分别 ±90／±180；必须统一为 WGS84。页面不自行纠正坐标系 |

来源类型和环境依据都是**提供者的声明**，导入成功不等于独立核实。真实来源不应使用 `authored-demo` 作为观测证据。未知环境不自动补全。图片、来信、研究作者身份、数据实时性不能从坐标推断。

## 输出信号

`createSignal(journey, index)` 生成：

```js
{
  version: '1.0',
  eventId: 'my-demo:one',
  journeyId: 'my-demo',
  subject: { name: '小满', species: '白鹳', scope: 'fictional' },
  source: { type: 'simulation', title: '...', license: 'CC0-1.0', attribution: '...', url: null },
  mode: 'simulation',
  observedAt: '2026-09-01T06:00:00Z',
  publishedAt: '...',
  environment: { habitat: 'wetland', daylight: 'day', basis: 'authored-demo' },
  appearance: { color: '#7dada4' },
  place: '示范湿地',
  location: { precision: 'withheld' }
}
```

`scope` 为 `fictional`、`individual` 或 `observation-series`。真实数据的 `mode` 始终为 `replay`。`publishedAt` 是此次发布信号的时刻，不能当作动物刚刚抵达。`eventId` 对应同一站，消费者可用它去重。环境到配色是创作映射，不是生物测量。

网页通过 CustomEvent 和同源 BroadcastChannel 发出信号；不发送任何网络请求。通道的请求消息为 `{ type: 'wildlink:request' }`，主页面会返回当前信号。离线文件的跨页通道因浏览器文件源隔离可能不可用，页内事件不受影响。

## 正式接入下一步

1. 从后台导出或在服务端读取已授权记录，不把后台令牌放进网页／GitHub。
2. 核对个体或群体、原始时区、坐标系、数据权利、更新时间和位置精度。
3. 在受控环境中按坐标查询土地覆盖栅格，并另行区分海洋与内陆水体。记录产品版本、年份和分类依据，无法判断时保留未知。
4. 不把跨日点位之间的直线插值说成真实飞行路径；敏感种群按物种和数据提供者要求决定延迟、聚合或不公开。
5. 导出这一版的旅程文件，在本地导入验收。持续订阅 API、刷新频率、过期状态和维护成本是下一阶段工作，本版没有实现。

参考： [Movebank 数据政策](https://www.movebank.org/cms/movebank-content/data-policy)、[Movebank REST API](https://github.com/movebank/movebank-api-doc)、[ESA WorldCover](https://esa-worldcover.org/en/data-access)。
