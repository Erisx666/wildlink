import test from 'node:test'
import assert from 'node:assert/strict'
import { DEMO, HABITATS, validateJourney, createSignal, readPreferences, preferencesHash } from '../engine.js'

const clone = () => structuredClone(DEMO)

test('demo is explicitly fictional, licensed and chronologically ordered', () => {
  const journey = validateJourney(DEMO)
  assert.equal(journey.source.type, 'simulation')
  assert.equal(journey.source.license, 'CC0-1.0')
  assert.equal(journey.points.length, 5)
  assert.deepEqual(journey.points.map((point) => point.habitat), ['wetland', 'ocean', 'forest', 'grassland', 'ocean'])
})

test('one journey drives distinct environmental colors and preserves its provenance', () => {
  const journey = validateJourney(DEMO)
  const ocean = createSignal(journey, 1, '2026-12-03T00:00:00Z')
  const forest = createSignal(journey, 2)
  assert.equal(ocean.appearance.color, HABITATS.ocean.color)
  assert.notEqual(ocean.appearance.color, forest.appearance.color)
  assert.equal(ocean.mode, 'simulation')
  assert.equal(ocean.observedAt, DEMO.points[1].timestamp)
  assert.equal(ocean.publishedAt, '2026-12-03T00:00:00Z')
  assert.equal(ocean.source.attribution, DEMO.source.attribution)
  assert.equal(ocean.subject.scope, 'fictional')
})

test('real GPS imports are replayed and never silently become live telemetry', () => {
  const data = clone()
  data.source.type = 'gps'
  const signal = createSignal(validateJourney(data), 0)
  assert.equal(signal.mode, 'replay')
  assert.equal(signal.subject.scope, 'individual')
})

test('an observation series never becomes a single-animal biography', () => {
  const data = clone()
  data.source.type = 'observation'
  assert.equal(createSignal(validateJourney(data), 0).subject.scope, 'observation-series')
})

test('an unverified or unsupported environment is represented as unknown', () => {
  const data = clone()
  delete data.points[0].environmentBasis
  data.points[1].habitat = 'toString'
  const journey = validateJourney(data)
  assert.equal(journey.points[0].habitat, 'unknown')
  assert.equal(journey.points[1].habitat, 'unknown')
})

test('precise coordinates stay out of publicly emitted signals', () => {
  const data = clone()
  data.points[0].latitude = 30.12345
  data.points[0].longitude = 110.67891
  const signal = createSignal(validateJourney(data), 0)
  assert.equal(signal.location.precision, 'withheld')
  assert.ok(!JSON.stringify(signal).includes('30.12345'))
  assert.ok(!JSON.stringify(signal).includes('110.67891'))
})

test('signals do not mutate source metadata when a consumer edits them', () => {
  const journey = validateJourney(DEMO)
  const signal = createSignal(journey, 0)
  signal.source.title = 'changed'
  assert.equal(journey.source.title, DEMO.source.title)
})

for (const [name, mutate] of [
  ['missing license', (data) => { delete data.source.license }],
  ['missing attribution', (data) => { delete data.source.attribution }],
  ['unsupported source type', (data) => { data.source.type = 'live' }],
  ['unsafe source URL', (data) => { data.source.url = 'javascript:alert(1)' }],
  ['timezone-free timestamp', (data) => { data.points[0].timestamp = '2026-09-01T06:00:00' }],
  ['out-of-order timestamp', (data) => { data.points[0].timestamp = data.points[2].timestamp }],
  ['invalid timestamp', (data) => { data.points[0].timestamp = 'not-a-date' }],
  ['duplicate station ID', (data) => { data.points[1].id = data.points[0].id }],
  ['incomplete coordinates', (data) => { data.points[0].latitude = 30 }],
  ['invalid longitude', (data) => { data.points[0].latitude = 30; data.points[0].longitude = 181 }],
  ['oversized name', (data) => { data.name = 'x'.repeat(25) }],
  ['oversized note', (data) => { data.points[0].note = 'x'.repeat(501) }],
  ['empty journey', (data) => { data.points = [] }],
]) test(`rejects ${name}`, () => {
  const data = clone()
  mutate(data)
  assert.throws(() => validateJourney(data))
})

test('shareable preferences round-trip without including precise locations or data', () => {
  const preferences = { name: '海边 & 小鸟', view: 'light', quiet: true }
  const hash = preferencesHash(preferences)
  assert.deepEqual(readPreferences(hash), preferences)
  assert.equal(readPreferences('#view=invalid&name=' + 'a'.repeat(100)).name.length, 24)
  assert.equal(readPreferences('#view=invalid').view, 'pet')
  assert.equal(readPreferences('#quiet=true').quiet, false)
})

test('malformed or older stored preferences cannot break startup', () => {
  for (const value of [null, {}, [], { name: 42 }, { view: '<script>' }]) {
    assert.deepEqual(readPreferences(preferencesHash(value)), { name: '', view: 'pet', quiet: false })
  }
})

test('invalid signal indexes are rejected', () => {
  const journey = validateJourney(DEMO)
  for (const index of [-1, 5, 0.5, NaN]) assert.throws(() => createSignal(journey, index))
})
