export const HABITATS = Object.freeze({
  wetland: { label: '湿地', color: '#7dada4', note: '浅浅的水，轻轻的风。', en: 'Wetland' },
  ocean: { label: '海洋', color: '#6e9ec0', note: '把远方的蓝，带到你身边。', en: 'Ocean' },
  forest: { label: '森林', color: '#77946e', note: '路过一片绿，也分你一点。', en: 'Forest' },
  grassland: { label: '草地', color: '#c5b376', note: '风把草地，吹成柔软的波浪。', en: 'Grassland' },
  unknown: { label: '未知环境', color: '#aaa99e', note: '这里的景色，还没有可靠记录。', en: 'Unknown' },
})

export const DEMO = {
  version: '1.0',
  id: 'little-visitor-demo',
  name: '小满',
  species: '白鹳',
  source: { type: 'simulation', title: '野外来客原创示范旅程', license: 'CC0-1.0', attribution: 'WildLink contributors', url: null },
  points: [
    { id: 'morning', timestamp: '2026-09-01T06:00:00Z', place: '清晨的湿地', habitat: 'wetland', daylight: 'day', note: '先在浅水边，停一小会儿。', environmentBasis: 'authored-demo' },
    { id: 'blue', timestamp: '2026-09-02T09:00:00Z', place: '一望无际的海', habitat: 'ocean', daylight: 'day', note: '今天的窗，替远方变成了蓝色。', environmentBasis: 'authored-demo' },
    { id: 'green', timestamp: '2026-09-03T10:00:00Z', place: '森林的上空', habitat: 'forest', daylight: 'day', note: '飞过树梢，把一点绿色留给你。', environmentBasis: 'authored-demo' },
    { id: 'gold', timestamp: '2026-09-04T13:00:00Z', place: '风吹过的草地', habitat: 'grassland', daylight: 'day', note: '慢一点也好，风景又不会跑掉。', environmentBasis: 'authored-demo' },
    { id: 'evening', timestamp: '2026-09-05T17:30:00Z', place: '海边的黄昏', habitat: 'ocean', daylight: 'dusk', note: '今天先走到这里。陪你安静待一会儿。', environmentBasis: 'authored-demo' },
  ],
}

const text = (value, max = 160) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const DATE_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/
const TYPES = ['simulation', 'gps', 'observation']

export function validateJourney(value) {
  if (!value || typeof value !== 'object' || value.version !== '1.0') throw new Error('需要 version 为 "1.0" 的旅程文件。')
  if (!text(value.id, 80) || !text(value.name, 24) || !text(value.species, 80)) throw new Error('请填写旅程编号、动物名字和物种，名字不超过 24 个字。')
  const source = value.source
  if (!source || !TYPES.includes(source.type) || !text(source.title) || !text(source.license, 80) || !text(source.attribution, 300)) throw new Error('旅程需要注明来源类型、名称、许可和署名。')
  if (source.url != null && (typeof source.url !== 'string' || !/^https:\/\//i.test(source.url))) throw new Error('来源链接必须是 HTTPS 地址。')
  if (!Array.isArray(value.points) || value.points.length < 2 || value.points.length > 10000) throw new Error('旅程需要 2 到 10,000 个记录点。')
  const ids = new Set()
  let previous = -Infinity
  const points = value.points.map((point) => {
    if (!point || !text(point.id, 80) || ids.has(point.id) || !text(point.place, 100)) throw new Error('每一站需要不同的编号和一个地点名称。')
    ids.add(point.id)
    const time = typeof point.timestamp === 'string' && DATE_WITH_ZONE.test(point.timestamp) ? Date.parse(point.timestamp) : NaN
    if (!Number.isFinite(time) || time <= previous) throw new Error('记录时间需要包含时区，并且按先后顺序排列。')
    previous = time
    const habitat = Object.hasOwn(HABITATS, point.habitat) ? point.habitat : 'unknown'
    if (point.note != null && (typeof point.note !== 'string' || point.note.length > 500)) throw new Error('每一站的文字请控制在 500 字以内。')
    if (point.latitude != null || point.longitude != null) {
      if (typeof point.latitude !== 'number' || typeof point.longitude !== 'number' || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) throw new Error('经纬度需要成对填写，并使用有效的数字。')
    }
    // An unverified habitat label is not promoted to an environmental observation.
    const basis = text(point.environmentBasis, 200) ? point.environmentBasis : null
    return {
      id: point.id, timestamp: point.timestamp, place: point.place,
      habitat: basis ? habitat : 'unknown',
      daylight: ['day', 'dusk', 'night'].includes(point.daylight) ? point.daylight : 'day',
      note: point.note || '', environmentBasis: basis,
      latitude: point.latitude ?? null, longitude: point.longitude ?? null,
    }
  })
  return {
    version: '1.0', id: value.id, name: value.name, species: value.species,
    source: { type: source.type, title: source.title, license: source.license, attribution: source.attribution, url: source.url || null },
    points,
  }
}

export function createSignal(journey, index, publishedAt = new Date().toISOString()) {
  if (!Number.isInteger(index) || index < 0 || index >= journey.points.length) throw new Error('没有这一站。')
  const point = journey.points[index]
  const habitat = HABITATS[point.habitat] || HABITATS.unknown
  return {
    version: '1.0', eventId: `${journey.id}:${point.id}`, journeyId: journey.id,
    subject: { name: journey.name, species: journey.species, scope: journey.source.type === 'observation' ? 'observation-series' : journey.source.type === 'gps' ? 'individual' : 'fictional' },
    source: { ...journey.source },
    mode: journey.source.type === 'simulation' ? 'simulation' : 'replay',
    observedAt: point.timestamp, publishedAt,
    environment: { habitat: point.habitat, daylight: point.daylight, basis: point.environmentBasis },
    appearance: { color: habitat.color },
    place: point.place,
    // Public signals intentionally omit exact coordinates, including imported ones.
    location: { precision: 'withheld' },
  }
}

export function readPreferences(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  return {
    name: (params.get('name') || '').trim().slice(0, 24),
    view: ['pet', 'light', 'card'].includes(params.get('view')) ? params.get('view') : 'pet',
    quiet: params.get('quiet') === '1',
  }
}

export function preferencesHash(preferences) {
  const params = new URLSearchParams({ name: typeof preferences?.name === 'string' ? preferences.name.slice(0, 24) : '', view: ['pet', 'light', 'card'].includes(preferences?.view) ? preferences.view : 'pet', quiet: preferences?.quiet === true ? '1' : '0' })
  return `#${params}`
}
