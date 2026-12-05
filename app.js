import { DEMO, HABITATS, validateJourney, createSignal } from './engine.js'
import { createLivingLight } from './light-renderer.js'

const $ = (selector) => document.querySelector(selector)
const desktop = document.documentElement.classList.contains('desktop')
const parameters = new URLSearchParams(location.search)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const notes = {
  wetland: '水边的一点青，慢慢抵达这里。',
  ocean: '远方的海，化成身边的一点蓝。',
  forest: '它经过的绿，静静落在你身边。',
  grassland: '草地与日光，留下一点温暖。',
  unknown: '远方暂时没有传来可靠的环境记录。',
}
const colors = { wetland: '#73cdb2', ocean: '#72a9df', forest: '#89bc77', grassland: '#e0b878', unknown: '#c4c4b7' }
let journey = validateJourney(DEMO)
let usingDemo = true
let index = 0
let paused = reducedMotion.matches || parameters.get('reduced')==='1'
let signal
let channel
let toastTimer, whisperTimer, touchTimer
let pointerDown = null
let moved = false
let nativeDragging = false
let light
let flock = parameters.get('flock') === '1'
let definition = desktop
try {
  const saved=JSON.parse(localStorage.getItem('wildlink-flight') || '{}')
  flock=parameters.has('flock') ? flock : saved.flock===true
  definition=typeof saved.definition==='boolean' ? saved.definition : desktop
} catch { /* Storage is optional for offline companions. */ }
if(parameters.has('definition'))definition=parameters.get('definition')==='clear'

try {
  const settings = $('#wildlink-settings')
  if (settings) {
    const value = JSON.parse(settings.textContent)
    journey = validateJourney(value.journey)
    usingDemo = value.usingDemo === true
    if(typeof value.flock==='boolean')flock=value.flock
    if(typeof value.definition==='boolean')definition=value.definition
    index = Math.max(0, Math.min(Number.isInteger(value.index) ? value.index : 0, journey.points.length - 1))
  }
} catch { journey = validateJourney(DEMO) }
try { channel = new BroadcastChannel('wildlink') } catch { /* Local file origins can disable cross-tab messaging. */ }

function toast(text) {
  clearTimeout(toastTimer)
  $('#toast').textContent = text
  $('#toast').classList.add('visible')
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4000)
}

function showWhisper(text) {
  clearTimeout(whisperTimer)
  clearTimeout(touchTimer)
  $('#whisper').textContent = text
  $('#whisper').classList.add('visible')
  document.documentElement.classList.add('is-touched')
  whisperTimer = setTimeout(() => $('#whisper').classList.remove('visible'), 5000)
  touchTimer = setTimeout(() => document.documentElement.classList.remove('is-touched'), 6000)
}

function publish() {
  const point = journey.points[index]
  const habitat = HABITATS[point.habitat]
  const tint = point.daylight === 'dusk' ? '#e5bd97' : colors[point.habitat]
  light.setColor(tint)
  document.documentElement.style.setProperty('--tint', tint)
  $('#environment').textContent = point.habitat === 'unknown' ? '环境未明' : habitat.label
  $('#environment-note').textContent = usingDemo ? notes[point.habitat] : point.note || notes[point.habitat]
  $('#desktop-place').textContent = `远方 · ${point.daylight === 'dusk' ? '黄昏' : habitat.label}`
  $('#desktop-source').textContent = journey.source.type === 'simulation' ? '模拟旅程' : '历史记录回放'
  $('#station-number').textContent = `${String(index + 1).padStart(2,'0')} / ${String(journey.points.length).padStart(2,'0')}`
  $('#source-line').textContent = journey.source.type === 'simulation' ? '原创模拟旅程 · 非实时动物信号' : '历史旅程回放 · 非实时定位'
  $('#source-title').textContent = `此刻连接：${journey.source.title}`
  $('#source-description').textContent = journey.source.type === 'simulation'
    ? '这一版用虚构旅程试验“远方生命的感知”。没有连接实时追踪，没有自动识别地形。你看到的环境与颜色均为示范。'
    : `正在回放提供者声明的${journey.source.type === 'observation' ? '观察序列，未必来自同一个体' : '个体定位记录'}。环境来自文件标注，本应用未独立核验。没有自动地形识别，没有实时追踪。`
  $('#source-credit').textContent = `${journey.source.attribution} · ${journey.source.license}`
  signal = createSignal(journey, index)
  signal.appearance.color = tint
  window.dispatchEvent(new CustomEvent('wildlink:signal', { detail: structuredClone(signal) }))
  channel?.postMessage(signal)
  for (const button of $('#stops').children) button.setAttribute('aria-pressed', String(Number(button.dataset.index) === index))
}

function choose(position) {
  if (!Number.isInteger(position) || position < 0 || position >= journey.points.length) return
  index = position
  publish()
  light.respond()
  showWhisper(journey.points[index].daylight === 'dusk' ? '远方的黄昏，也经过了这里。' : notes[journey.points[index].habitat])
}
function next() { choose((index + 1) % journey.points.length) }
function setPaused(value) {
  paused = Boolean(value)
  light.setPaused(paused)
  $('#pause').textContent = paused ? '让光继续流动' : '安静停留'
  $('#pause').setAttribute('aria-pressed', String(paused))
  window.webkit?.messageHandlers?.wildlinkAction?.postMessage({ action:'pauseChanged', paused })
}
function visualChanged() {
  light.setFlock(flock)
  light.setDefinition(definition)
  $('#flock').textContent=flock?'独自飞行':'与鸟群同行'
  $('#flock').setAttribute('aria-pressed',String(flock))
  $('#definition').setAttribute('aria-pressed',String(definition))
  $('#definition').textContent=definition?'清晰轮廓 · 已开启':'清晰轮廓 · 已关闭'
  try { localStorage.setItem('wildlink-flight',JSON.stringify({flock,definition})) } catch { /* Storage may be disabled. */ }
  window.webkit?.messageHandlers?.wildlinkAction?.postMessage({action:'flightChanged',flock,definition})
}
function setFlock(value = !flock) { flock=Boolean(value);visualChanged() }
function setDefinition(value = !definition) { definition=Boolean(value);visualChanged() }
function renderStops() {
  $('#stops').replaceChildren()
  journey.points.forEach((point, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.index = String(i)
    button.setAttribute('aria-label', `第 ${i+1} 站：${point.place}`)
    button.style.setProperty('--stop-color', point.daylight === 'dusk' ? '#e5bd97' : colors[point.habitat])
    const dot = document.createElement('span')
    dot.setAttribute('aria-hidden','true')
    button.append(dot, document.createTextNode(journey.points.length > 7 ? String(i+1) : point.daylight === 'dusk' ? '黄昏' : HABITATS[point.habitat].label))
    button.addEventListener('click', () => choose(i))
    $('#stops').append(button)
  })
}

try {
  light = createLivingLight($('#light'), { desktop, reducedMotion: reducedMotion.matches || parameters.get('reduced')==='1', forceCanvas:parameters.get('renderer')==='2d', still: parameters.get('still'), flock, definition, phase:Number(parameters.get('phase') || 0) })
  window.wildlink = Object.freeze({ current: () => structuredClone(signal), next, choose, pause: () => setPaused(!paused), active: (value) => light.setActive(Boolean(value)), about: () => $('#about').showModal(), flock:setFlock, definition:setDefinition, visual:()=>({flock,definition}) })
  renderStops()
  visualChanged()
  publish()
  setPaused(paused)
  document.documentElement.dataset.ready = 'true'
} catch (error) {
  $('#environment-note').textContent = '这个设备暂时无法显示微光。请换一个浏览器再打开。'
  console.error('WildLink light renderer:', error)
  document.documentElement.dataset.ready = 'false'
}

channel?.addEventListener('message', ({ data }) => {
  if (data?.type === 'wildlink:request' && signal) channel.postMessage(signal)
})
$('#presence').addEventListener('pointermove', (event) => {
  const rect = $('#light').getBoundingClientRect()
  const x = (event.clientX - rect.left - rect.width/2)/(rect.width/2)
  const y = -(event.clientY - rect.top - rect.height/2)/(rect.height/2)
  const proximity = Math.max(0, 1-Math.hypot(x,y)*2)
  light?.setPointer(x,y,proximity)
  document.documentElement.classList.toggle('is-near', proximity > .1)
  if (pointerDown && Math.hypot(event.clientX-pointerDown.x,event.clientY-pointerDown.y)>6) {
    moved = true
    if (desktop && !nativeDragging && window.webkit?.messageHandlers?.wildlinkAction) {
      nativeDragging = true
      window.webkit.messageHandlers.wildlinkAction.postMessage({action:'drag'})
    }
  }
})
$('#presence').addEventListener('pointerleave', () => { light?.setPointer(0,0,0);document.documentElement.classList.remove('is-near') })
$('#presence').addEventListener('pointerdown', (event) => { pointerDown={x:event.clientX,y:event.clientY};moved=false;nativeDragging=false })
$('#presence').addEventListener('pointerup', () => { pointerDown=null })
$('#presence').addEventListener('pointercancel', () => { pointerDown=null;moved=false;nativeDragging=false })
window.addEventListener('blur', () => { pointerDown=null;nativeDragging=false;light?.setPointer(0,0,0) })
$('#presence').addEventListener('click', (event) => { if (light && (!moved || event.detail===0)) next() })
$('#presence').addEventListener('contextmenu', (event) => {
  if (desktop && window.webkit?.messageHandlers?.wildlinkAction) { event.preventDefault();window.webkit.messageHandlers.wildlinkAction.postMessage({action:'menu'}) }
})
$('#flock').addEventListener('click',()=>setFlock())
$('#definition').addEventListener('click',()=>setDefinition())
$('#pause').addEventListener('click', () => setPaused(!paused))
$('#about-open').addEventListener('click', () => $('#about').showModal())
$('#desktop-open').addEventListener('click', () => $('#take-home').showModal())
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', (event) => {
  const rect = dialog.getBoundingClientRect()
  if (event.target===dialog && (event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)) dialog.close()
})
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', () => window.webkit?.messageHandlers?.wildlinkAction?.postMessage({action:'dialogClosed'}))
$('#journey-file').addEventListener('change', async ({target}) => {
  const file=target.files[0]
  if (!file) return
  try {
    if(file.size>5*1024*1024)throw new Error('文件超过 5 MB，请先精简。')
    const imported=validateJourney(JSON.parse(await file.text()))
    journey=imported;usingDemo=false;index=0
    renderStops();publish()
    $('#import-status').textContent=`已在本机读取 ${journey.points.length} 站，没有上传文件。`
    showWhisper('新的远方，正在这里显现。')
  } catch(error) { $('#import-status').textContent=error instanceof SyntaxError?'文件不是有效 JSON，原旅程保持不变。':`${error.message} 原旅程保持不变。` }
  target.value=''
})
$('#download-html').addEventListener('click', async () => {
  try {
    let html
    if(location.protocol==='file:')html=document.documentElement.outerHTML
    else{const response=await fetch('./wildlink-companion.html');if(!response.ok)throw new Error('offline');html=await response.text()}
    const doc=new DOMParser().parseFromString(html,'text/html')
    doc.documentElement.className='';doc.body.className=''
    doc.querySelector('#wildlink-settings')?.remove()
    doc.querySelectorAll('dialog').forEach(dialog=>dialog.removeAttribute('open'))
    const settings=doc.createElement('script');settings.type='application/json';settings.id='wildlink-settings'
    const safe={...journey,points:journey.points.map(point=>({...point,latitude:null,longitude:null}))}
    settings.textContent=JSON.stringify({journey:safe,usingDemo,index,flock,definition}).replace(/</g,'\\u003c');doc.head.append(settings)
    const content=`<!doctype html>\n${doc.documentElement.outerHTML}`
    if(window.webkit?.messageHandlers?.wildlinkDownload){window.webkit.messageHandlers.wildlinkDownload.postMessage({name:'野外来客-微光.html',content});return}
    const url=URL.createObjectURL(new Blob([content],{type:'text/html;charset=utf-8'}))
    const link=document.createElement('a');link.href=url;link.download='野外来客-微光.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    toast('保存好了。双击“野外来客-微光.html”，微光会在离线小窗里出现。')
  }catch{toast('离线文件暂时无法下载，请稍后再试。')}
})
function visibility() { light?.setActive(!document.hidden);document.body.classList.toggle('is-hidden',document.hidden) }
document.addEventListener('visibilitychange',visibility)
visibility()
window.addEventListener('pagehide',()=>light?.destroy(),{once:true})
