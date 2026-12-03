import { DEMO, HABITATS, validateJourney, createSignal, readPreferences, preferencesHash } from './engine.js'

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
let journey = validateJourney(DEMO)
let usingDemo = true
let embedded = null
try {
  const settings = $('#wildlink-settings')
  if (settings) {
    embedded = JSON.parse(settings.textContent)
    if (embedded.journey) { journey = validateJourney(embedded.journey); usingDemo = embedded.usingDemo === true }
  }
} catch { embedded = null }
let saved = null
try { saved = JSON.parse(localStorage.getItem('wildlink-preferences')) } catch { /* Offline/private browsers can disable storage. */ }
const preferences = readPreferences(location.hash || preferencesHash(embedded?.preferences || saved || { name: '', view: 'pet', quiet: false }))
let index = 0
let playing = false
let timer = null
let toastTimer = null
let petTimer = null
let signal
let drag = null
let channel
try { channel = new BroadcastChannel('wildlink') } catch { /* The DOM event works without cross-tab messaging. */ }
if (channel) channel.addEventListener('message', (event) => {
  if (event.data?.type === 'wildlink:request' && signal) channel.postMessage(signal)
})
const companionOnly = new URLSearchParams(location.search).get('companion') === '1'
document.body.classList.toggle('companion-only', companionOnly)
if (companionOnly) $('#make-open').textContent = '我的小伙伴 ↗'

function toast(message) {
  clearTimeout(toastTimer)
  $('#toast').textContent = message
  $('#toast').classList.add('visible')
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3500)
}

function animalName() { return preferences.name || journey.name }

function persist() {
  try { localStorage.setItem('wildlink-preferences', JSON.stringify(preferences)) } catch { /* Settings still work in memory. */ }
  try { history.replaceState(null, '', preferencesHash(preferences)) } catch { /* Some offline browsers disallow history changes. */ }
}

function download(content, name, type = 'application/json') {
  if (window.webkit?.messageHandlers?.wildlinkDownload) {
    window.webkit.messageHandlers.wildlinkDownload.postMessage({ content, name, type })
    return
  }
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function updatePlayback() {
  clearTimeout(timer)
  timer = null
  const active = playing && !preferences.quiet
  $('#play-toggle').setAttribute('aria-label', active ? '暂停旅程' : index === journey.points.length - 1 ? '重新播放旅程' : '播放旅程')
  $('#play-toggle').setAttribute('aria-pressed', String(!active))
  $('#play-icon').textContent = active ? 'Ⅱ' : '▷'
  $('#quiet-toggle').setAttribute('aria-pressed', String(preferences.quiet))
  document.body.classList.toggle('is-quiet', preferences.quiet)
  if (active && !document.hidden && index < journey.points.length - 1) timer = setTimeout(() => moveTo(index + 1), 9000)
}

function renderStops() {
  const stops = $('#stops')
  stops.replaceChildren()
  journey.points.forEach((point, position) => {
    const button = document.createElement('button')
    button.className = 'stop'
    button.setAttribute('aria-label', `第 ${position + 1} 站：${point.place}`)
    button.setAttribute('aria-pressed', String(position === index))
    const dot = document.createElement('span')
    dot.setAttribute('aria-hidden', 'true')
    button.append(dot, document.createTextNode(journey.points.length > 8 ? String(position + 1) : HABITATS[point.habitat].label))
    button.addEventListener('click', () => moveTo(position))
    stops.append(button)
  })
}

function render() {
  const point = journey.points[index]
  const name = animalName()
  const scene = $('#scene')
  scene.dataset.habitat = point.habitat
  scene.dataset.daylight = point.daylight
  scene.dataset.view = preferences.view
  const habitat = HABITATS[point.habitat]
  scene.style.setProperty('--scene-color', habitat.color)
  $('#pet-name').textContent = name
  $('#pet-species').textContent = journey.source.type === 'observation' ? `${journey.species} · 群体观察` : `一位${journey.species}朋友`
  $('#window-animal').textContent = `${name}的旅程`
  $('#pet').setAttribute('aria-label', `摸摸${name}，也可以按住拖动它`)
  $('#scene-note').textContent = point.note || habitat.note
  $('#place-name').textContent = point.place
  $('#scene-day').textContent = `旅程第 ${index + 1} 站`
  const dot = document.createElement('span')
  $('#habitat-tag').replaceChildren(dot, document.createTextNode(habitat.label))
  $('#postcard-note').textContent = point.note || habitat.note
  $('#postcard-sign').textContent = `—— 路过这里的${name}`
  const simulated = journey.source.type === 'simulation'
  $('#source-badge').textContent = simulated ? '示范旅程 · 非实时定位' : '历史记录回放 · 非实时定位'
  $('#about-source-title').textContent = `当前：${journey.source.title}`
  $('#about-source-detail').textContent = simulated
    ? `${name}是示范角色，路线、环境与文字均为创作示范，不代表一只真实动物的移动。这里没有实时追踪，也没有自动地形识别。`
    : journey.source.type === 'observation'
      ? '这是导入的历史观察序列，不代表同一个体的连续移动。环境来自文件标注，本应用未独立核验，也不会根据坐标自动判断地形。许可与授权需要由提供者确认。'
      : '这是导入的历史个体定位记录。来源类型由提供者声明，环境来自文件标注，本应用未独立核验，也不会根据坐标自动判断地形。许可与授权需要由提供者确认。'
  const details = $('#source-details')
  details.replaceChildren()
  for (const [label, value] of [['许可', journey.source.license], ['署名', journey.source.attribution], ['记录时间', point.timestamp], ['环境依据', point.environmentBasis || '未提供，显示为未知'], ['来源链接', journey.source.url]]) {
    if (!value) continue
    const term = document.createElement('dt')
    const description = document.createElement('dd')
    term.textContent = label
    description.textContent = value
    details.append(term, description)
  }
  $('#progress-label').textContent = `${String(index + 1).padStart(2, '0')} / ${String(journey.points.length).padStart(2, '0')}`
  $('#progress-fill').style.width = `${(index + 1) / journey.points.length * 100}%`
  $('#next-stop').replaceChildren(document.createTextNode(index === journey.points.length - 1 ? '再走一次 ' : '去下一站 '))
  const arrow = document.createElement('span')
  arrow.setAttribute('aria-hidden', 'true')
  arrow.textContent = index === journey.points.length - 1 ? '↺' : '→'
  $('#next-stop').append(arrow)
  $$('.stop').forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)))
  $$('[data-view]').filter((element) => element.tagName === 'BUTTON').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === preferences.view)))
  signal = createSignal(journey, index)
  signal.subject.name = name
  window.wildlink = Object.freeze({ current: () => structuredClone(signal) })
  window.dispatchEvent(new CustomEvent('wildlink:signal', { detail: structuredClone(signal) }))
  channel?.postMessage(signal)
  updatePlayback()
}

function moveTo(position) {
  index = Math.max(0, Math.min(position, journey.points.length - 1))
  if (index === journey.points.length - 1) playing = false
  $('#pet-position').style.removeProperty('--pet-x')
  $('#pet-position').style.removeProperty('--pet-y')
  render()
}

function changeView(view) {
  preferences.view = view
  persist()
  render()
}

function petBird() {
  clearTimeout(petTimer)
  const words = ['嗯，我在。', '也分你一点好心情。', '今天也陪你，慢慢来。', '收到你的摸摸啦。']
  $('#floating-word').textContent = words[Math.floor(Math.random() * words.length)]
  $('#floating-word').classList.add('visible')
  $('#pet-position').classList.add('is-petted')
  petTimer = setTimeout(() => {
    $('#floating-word').classList.remove('visible')
    $('#pet-position').classList.remove('is-petted')
  }, 2200)
}

$('#next-stop').addEventListener('click', () => {
  if (index === journey.points.length - 1) { playing = false; moveTo(0) }
  else moveTo(index + 1)
})
$('#play-toggle').addEventListener('click', () => {
  preferences.quiet = false
  playing = !playing
  if (playing && index === journey.points.length - 1) index = 0
  persist()
  render()
})
$('#quiet-toggle').addEventListener('click', () => {
  preferences.quiet = !preferences.quiet
  playing = !preferences.quiet
  if (playing && index === journey.points.length - 1) index = 0
  persist()
  render()
  toast(preferences.quiet ? '好，我们就安静待着。你随时可以带它去下一站。' : '继续慢慢看看远方。')
})
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('is-hidden', document.hidden)
  updatePlayback()
})
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => {
  if (event.matches) { playing = false; updatePlayback() }
})
$$('.view-switch button').forEach((button) => button.addEventListener('click', () => changeView(button.dataset.view)))
$$('[data-idea]').forEach((button) => button.addEventListener('click', () => {
  changeView(button.dataset.idea)
  $('#companion').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' })
  const messages = { light: '先试试屏幕里的光。它不会开启家里的灯。', card: '先从一张明信片开始。珠串和织物配色，欢迎继续共创。', pet: '同一段旅程，等你创造下一种陪伴。' }
  toast(messages[button.dataset.idea])
}))

$('#pet').addEventListener('click', (event) => { if (!drag?.moved || event.detail === 0) petBird() })
$('#pet').addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.isPrimary === false) return
  const pet = $('#pet-position')
  const style = getComputedStyle(pet)
  drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: parseFloat(style.getPropertyValue('--pet-x')) || 0, y: parseFloat(style.getPropertyValue('--pet-y')) || 0, moved: false }
  $('#pet').setPointerCapture(event.pointerId)
})
$('#pet').addEventListener('pointermove', (event) => {
  if (!drag || drag.id !== event.pointerId) return
  const dx = event.clientX - drag.startX
  const dy = event.clientY - drag.startY
  if (Math.hypot(dx, dy) > 5) drag.moved = true
  if (!drag.moved) return
  const scene = $('#scene')
  const pet = $('#pet-position')
  pet.classList.add('is-dragging')
  const maxX = Math.max(0, (scene.clientWidth - pet.clientWidth) / 2 - 12)
  pet.style.setProperty('--pet-x', `${Math.max(-maxX, Math.min(maxX, drag.x + dx))}px`)
  pet.style.setProperty('--pet-y', `${Math.max(-(scene.clientHeight - pet.clientHeight - 95), Math.min(18, drag.y + dy))}px`)
})
function releasePet() {
  $('#pet-position').classList.remove('is-dragging')
  $('#pet-position').style.setProperty('--pet-y', '0px')
  if (drag) drag.id = null
}
$('#pet').addEventListener('pointerup', releasePet)
$('#pet').addEventListener('pointercancel', releasePet)
$('#pet').addEventListener('lostpointercapture', releasePet)
window.addEventListener('blur', releasePet)
window.addEventListener('resize', () => {
  $('#pet-position').style.removeProperty('--pet-x')
  $('#pet-position').style.removeProperty('--pet-y')
})

$('#fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if ($('#companion').requestFullscreen) await $('#companion').requestFullscreen()
    else toast('这个浏览器暂不支持全屏，仍然可以正常陪伴。')
  } catch { toast('这个浏览器暂时不能全屏，仍然可以正常陪伴。') }
})

$('#make-open').addEventListener('click', () => {
  $('#name-input').value = animalName()
  $$('input[name="companion-view"]').forEach((input) => { input.checked = input.value === preferences.view })
  $('#quiet-input').checked = preferences.quiet
  $('#make-dialog').showModal()
})
function applyDraft() {
  preferences.name = $('#name-input').value.trim().slice(0, 24) || journey.name
  preferences.view = $('input[name="companion-view"]:checked').value
  preferences.quiet = $('#quiet-input').checked
  if (preferences.quiet) playing = false
  persist()
  render()
}
$('#save-companion').addEventListener('click', () => {
  applyDraft()
  $('#make-dialog').close()
  $('#companion').scrollIntoView({ block: 'center', behavior: 'smooth' })
  toast(`${animalName()}，以后就在这扇窗里陪你。`)
})

async function downloadCompanion() {
  try {
    let html
    if (location.protocol === 'file:') html = `<!doctype html>\n${document.documentElement.outerHTML}`
    else {
      const response = await fetch('./wildlink-companion.html')
      if (!response.ok) throw new Error('offline-template-unavailable')
      html = await response.text()
    }
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    parsed.querySelector('#wildlink-settings')?.remove()
    const settings = parsed.createElement('script')
    settings.type = 'application/json'
    settings.id = 'wildlink-settings'
    const shareableJourney = { ...journey, points: journey.points.map((point) => ({ ...point, latitude: null, longitude: null })) }
    settings.textContent = JSON.stringify({ preferences, journey: shareableJourney, usingDemo }).replace(/</g, '\\u003c')
    parsed.head.append(settings)
    parsed.querySelectorAll('dialog').forEach((dialog) => dialog.removeAttribute('open'))
    parsed.querySelector('#toast')?.classList.remove('visible')
    download(`<!doctype html>\n${parsed.documentElement.outerHTML}`, '野外来客-双击陪伴.html', 'text/html;charset=utf-8')
    toast(window.webkit?.messageHandlers?.wildlinkDownload ? '请选择保存位置。保存后双击 HTML 文件，就能离线打开。' : '下载好了。双击“野外来客-双击陪伴.html”，就能离线打开。')
  } catch { toast('离线文件暂时没有准备好。请先运行项目的 npm run build，再试一次。') }
}
$('#download-main').addEventListener('click', downloadCompanion)
$('#download-companion').addEventListener('click', () => { applyDraft(); downloadCompanion() })
$('#copy-link').addEventListener('click', async () => {
  applyDraft()
  if (location.protocol === 'file:') { toast('离线文件没有公共链接。可以直接把下载的 HTML 文件发给朋友。'); return }
  const url = new URL(location.href)
  url.hash = preferencesHash(preferences)
  if (!usingDemo) { toast('链接不会包含导入的旅程。请下载小伙伴文件，连同来源一起分享。'); return }
  try {
    await navigator.clipboard.writeText(url.href)
    toast(['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) ? '已复制本机预览链接；其他人需要部署后的网址，或离线文件。' : '已复制。朋友打开，就是你选好的小窗。')
  } catch {
    toast('浏览器不允许自动复制，可以从地址栏复制链接。')
  }
})
$('#journey-file').addEventListener('change', async (event) => {
  const file = event.target.files[0]
  if (!file) return
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5 MB，请先精简记录点。')
    const imported = validateJourney(JSON.parse(await file.text()))
    journey = imported
    usingDemo = false
    preferences.name = imported.name
    preferences.quiet = true
    playing = false
    index = 0
    $('#name-input').value = imported.name
    $('#quiet-input').checked = true
    renderStops()
    persist()
    render()
    $('#import-status').textContent = `已导入 ${journey.points.length} 站。文件只在本机处理；点击“好了”开始陪伴。`
  } catch (error) {
    $('#import-status').textContent = error instanceof SyntaxError ? '文件不是有效的 JSON，原旅程保持不变。' : `${error.message} 原旅程保持不变。`
  }
  event.target.value = ''
})
$('#download-example').addEventListener('click', () => download(JSON.stringify(DEMO, null, 2), 'wildlink-journey-example.json'))
$('#download-signal').addEventListener('click', () => download(JSON.stringify(signal, null, 2), 'wildlink-signal.json'))
for (const selector of ['#about-open', '#source-open']) $(selector).addEventListener('click', () => $('#about-dialog').showModal())
$('#about-close').addEventListener('click', () => $('#about-dialog').close())
$$('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => {
  const rect = dialog.getBoundingClientRect()
  if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close()
}))
renderStops()
render()
document.body.classList.toggle('is-hidden', document.hidden)
