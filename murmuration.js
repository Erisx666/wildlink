import { createMurmuration } from './murmuration-core.js'

const $=selector=>document.querySelector(selector)
const canvas=$('#flock-canvas')
const parameters=new URLSearchParams(location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const palettes={tide:['#a1d5db','#c8e5d6'],forest:['#a4c6a1','#d7d9b0'],dusk:['#deb194','#e9d3b7']}
let palette=parameters.get('palette') in palettes?parameters.get('palette'):'tide'
try { const saved=JSON.parse($('#study-settings')?.textContent||'{}');if(saved.palette in palettes)palette=saved.palette } catch { /* Optional offline preferences. */ }
const flock=createMurmuration(innerWidth<650?1100:1800,7041)
let gl
try { if(parameters.get('renderer')!=='2d')gl=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power',premultipliedAlpha:true}) } catch { /* Canvas remains available. */ }
let paused=reduced.matches||parameters.get('still')==='1',sparse=false,frame=null,lastTime=0,lastDraw=0
let width=1,height=1,dpr=1,worldWidth=1,worldHeight=1,frames=0,active=true
const leader={active:false,x:0,y:0}
const hex=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255)
let color=hex(palettes[palette][0]),targetColor=[...color],warm=hex(palettes[palette][1])
const particleData=new Float32Array(flock.count*8)
const trailData=new Float32Array(flock.count*2*4)
for(let i=0;i<flock.count;i++)particleData.set(flock.seeds.subarray(i*4,i*4+4),i*8+3)
let draw,dispose=()=>{}

if(gl){
  const vertex=`#version 300 es
  precision highp float;
  in vec3 aPosition;in vec4 aSeed;
  uniform vec2 uProjection;uniform float uDpr;uniform float uGlow;uniform float uSparse;uniform float uTime;
  out float vAlpha;out float vWarm;
  void main(){
    vec3 p=aPosition;
    float angle=sin(uTime*.17)*.13;
    p.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p.xz;
    p.y+=sin(uTime*10.+aSeed.w*30.)*.0025;
    float depth=4.8/(4.8-p.z*.42);
    gl_Position=vec4(p.xy*uProjection*depth,0.,1.);
    if(uSparse>.5&&aSeed.w>.55)gl_Position=vec4(3.,3.,0.,1.);
    float size=(1.2+aSeed.w*.8)*depth;
    gl_PointSize=(uGlow>.5?size*4.:size)*uDpr;
    vAlpha=(.33+aSeed.w*.42)*clamp(depth,.65,1.4);
    vWarm=aSeed.w;
  }`
  const fragment=`#version 300 es
  precision highp float;
  uniform vec3 uColor;uniform vec3 uWarm;uniform float uGlow;
  in float vAlpha;in float vWarm;out vec4 frag;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
    float a=exp(-r*(uGlow>.5?4.:3.))*vAlpha*(uGlow>.5?.037:.82);
    vec3 tint=mix(uColor,uWarm,pow(vWarm,7.)*.5);
    frag=vec4(tint*a,a);
  }`
  const lineVertex=`#version 300 es
  precision highp float;in vec3 aPosition;in float aLight;uniform vec2 uProjection;uniform float uTime;out float vLight;
  void main(){vec3 p=aPosition;float angle=sin(uTime*.17)*.13;p.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p.xz;float depth=4.8/(4.8-p.z*.42);gl_Position=vec4(p.xy*uProjection*depth,0.,1.);vLight=aLight*depth;}`
  const lineFragment=`#version 300 es
  precision highp float;in float vLight;uniform vec3 uColor;out vec4 frag;void main(){frag=vec4(uColor*vLight,vLight);}`
  function program(v,f){const p=gl.createProgram();for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));gl.attachShader(p,shader);gl.deleteShader(shader)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
  const points=program(vertex,fragment),lines=program(lineVertex,lineFragment)
  const uniforms=(p,names)=>Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]))
  const p=uniforms(points,['uProjection','uDpr','uGlow','uSparse','uTime','uColor','uWarm'])
  const l=uniforms(lines,['uProjection','uTime','uColor'])
  const vao=gl.createVertexArray(),buffer=gl.createBuffer()
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,particleData,gl.DYNAMIC_DRAW)
  for(const [name,size,offset] of [['aPosition',3,0],['aSeed',4,12]]){const loc=gl.getAttribLocation(points,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset)}
  const lineVao=gl.createVertexArray(),lineBuffer=gl.createBuffer()
  gl.bindVertexArray(lineVao);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuffer);gl.bufferData(gl.ARRAY_BUFFER,trailData,gl.DYNAMIC_DRAW)
  for(const [name,size,offset] of [['aPosition',3,0],['aLight',1,12]]){const loc=gl.getAttribLocation(lines,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,16,offset)}
  draw=()=>{
    for(let i=0;i<flock.count;i++){
      const j=i*3,k=i*8,seed=flock.seeds[i*4+3]
      particleData.set(flock.positions.subarray(j,j+3),k)
      const tail=Math.min(.085,.045+seed*.035),visible=seed>.62&&(!sparse||seed<.55)
      trailData.set([flock.positions[j]-flock.velocities[j]*tail,flock.positions[j+1]-flock.velocities[j+1]*tail,flock.positions[j+2]-flock.velocities[j+2]*tail,0,flock.positions[j],flock.positions[j+1],flock.positions[j+2],visible?.12:0],k)
    }
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
    gl.useProgram(lines);gl.bindVertexArray(lineVao);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,trailData)
    gl.uniform2f(l.uProjection,2/worldWidth,2/worldHeight);gl.uniform1f(l.uTime,flock.time);gl.uniform3fv(l.uColor,color);gl.drawArrays(gl.LINES,0,flock.count*2)
    gl.useProgram(points);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,particleData)
    gl.uniform2f(p.uProjection,2/worldWidth,2/worldHeight);gl.uniform1f(p.uDpr,dpr);gl.uniform1f(p.uSparse,sparse?1:0);gl.uniform1f(p.uTime,flock.time)
    gl.uniform3fv(p.uColor,color);gl.uniform3fv(p.uWarm,warm)
    gl.uniform1f(p.uGlow,1);gl.drawArrays(gl.POINTS,0,flock.count)
    gl.uniform1f(p.uGlow,0);gl.drawArrays(gl.POINTS,0,flock.count)
  }
  dispose=()=>{gl.deleteBuffer(buffer);gl.deleteBuffer(lineBuffer);gl.deleteVertexArray(vao);gl.deleteVertexArray(lineVao);gl.deleteProgram(points);gl.deleteProgram(lines)}
  canvas.dataset.renderer='webgl2'
}else{
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('这个设备暂时无法显示鸟浪')
  draw=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='lighter';const tint=color.map(v=>Math.round(v*255)).join(',');for(let i=0;i<flock.count;i++){const j=i*3,seed=flock.seeds[i*4+3];if(sparse&&seed>.55)continue;const depth=4.8/(4.8-flock.positions[j+2]*.42);const x=canvas.width/2+flock.positions[j]*depth/worldWidth*canvas.width,y=canvas.height/2-flock.positions[j+1]*depth/worldHeight*canvas.height;ctx.fillStyle=`rgba(${tint},${.3+seed*.35})`;ctx.beginPath();ctx.arc(x,y,(.65+seed*.3)*dpr*depth,0,Math.PI*2);ctx.fill()}}
  canvas.dataset.renderer='canvas2d'
}
function resize(){const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;dpr=Math.min(devicePixelRatio||1,1.75);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);worldWidth=Math.max(5.8,5.2*width/height);worldHeight=worldWidth*height/width;requestFrame()}
function requestFrame(){if(!frame&&active)frame=requestAnimationFrame(tick)}
function tick(timestamp){frame=null;if(!active)return;const dt=Math.min((timestamp-lastTime)/1000,1/30);if(timestamp-lastDraw>=1000/45){lastTime=timestamp;lastDraw=timestamp;if(!paused)flock.step(dt,leader);color=color.map((v,i)=>v+(targetColor[i]-v)*(1-Math.exp(-Math.max(dt,.016)*2)));draw();frames++;canvas.dataset.time=flock.time.toFixed(3);canvas.dataset.frames=String(frames);canvas.dataset.following=String(leader.active);if(paused&&color.every((v,i)=>Math.abs(v-targetColor[i])<.001))return}requestFrame()}
function setPalette(name){if(!(name in palettes))return;palette=name;targetColor=hex(palettes[name][0]);warm=hex(palettes[name][1]);document.documentElement.style.setProperty('--accent',palettes[name][0]);for(const b of document.querySelectorAll('[data-palette]'))b.setAttribute('aria-pressed',String(b.dataset.palette===name));requestFrame()}
function setPaused(value){paused=Boolean(value);$('#pause').textContent=paused?'继续':'停留';$('#pause').setAttribute('aria-pressed',String(paused));lastTime=performance.now();requestFrame()}
function release(){leader.active=false;document.body.classList.remove('following');$('#instruction').innerHTML='把鼠标带进光里，轻轻移动。<small>触屏可拖动 · 空格暂停</small>';requestFrame()}
function move(x,y){leader.active=true;leader.x=Math.max(-worldWidth/2+1.35,Math.min(worldWidth/2-1.35,(x/width-.5)*worldWidth));leader.y=Math.max(-worldHeight/2+.85,Math.min(worldHeight/2-.85,(.5-y/height)*worldHeight));$('#leader').style.left=`${x}px`;$('#leader').style.top=`${y}px`;document.body.classList.add('following');$('#instruction').innerHTML='你牵引方向，它们保留节奏。<small>移开鼠标，让它们自在流动</small>';requestFrame()}
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)move(e.clientX,e.clientY)})
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);move(e.clientX,e.clientY)})
canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()})
canvas.addEventListener('pointerleave',release);canvas.addEventListener('pointercancel',release);window.addEventListener('blur',release)
canvas.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){e.preventDefault();const dx=e.key==='ArrowRight'?35:e.key==='ArrowLeft'?-35:0,dy=e.key==='ArrowDown'?35:e.key==='ArrowUp'?-35:0;move((leader.x/worldWidth+.5)*width+dx,(.5-leader.y/worldHeight)*height+dy)}})
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!['BUTTON','INPUT'].includes(e.target.tagName)){e.preventDefault();setPaused(!paused)}if(e.key==='Escape')release()})
for(const b of document.querySelectorAll('[data-palette]'))b.addEventListener('click',()=>setPalette(b.dataset.palette))
$('#pause').addEventListener('click',()=>setPaused(!paused))
$('#density').addEventListener('click',()=>{sparse=!sparse;$('#density').textContent=sparse?'恢复密度':'更疏朗';$('#density').setAttribute('aria-pressed',String(sparse));requestFrame()})
$('#about-button').addEventListener('click',()=>{release();$('#about').showModal()})
$('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#instruction').textContent='这个浏览器暂不支持全屏，仍可在当前窗口体验。'}})
$('#download').addEventListener('click',async()=>{try{let html;if(location.protocol==='file:')html=document.documentElement.outerHTML;else{const response=await fetch('./murmuration.html');if(!response.ok)throw Error();html=await response.text()}const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelector('#about').removeAttribute('open');doc.querySelector('#study-settings')?.remove();doc.body.classList.remove('following');const settings=doc.createElement('script');settings.id='study-settings';settings.type='application/json';settings.textContent=JSON.stringify({palette});doc.head.append(settings);const content='<!doctype html>\n'+doc.documentElement.outerHTML;if(window.webkit?.messageHandlers?.wildlinkDownload){window.webkit.messageHandlers.wildlinkDownload.postMessage({name:'鸟浪-鼠标伴侣.html',content});return}const url=URL.createObjectURL(new Blob([content],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='鸟浪-鼠标伴侣.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{$('#instruction').textContent='暂时无法保存，可继续在此体验。'}})
document.addEventListener('visibilitychange',()=>{active=!document.hidden;if(!active&&frame){cancelAnimationFrame(frame);frame=null}else{lastTime=performance.now();requestFrame()}})
reduced.addEventListener('change',e=>setPaused(e.matches))
window.addEventListener('pagehide',()=>{active=false;if(frame)cancelAnimationFrame(frame);dispose()},{once:true})
window.addEventListener('resize',resize)
window.murmuration=Object.freeze({setPalette,pause:()=>setPaused(!paused),release,snapshot:()=>({ready:document.documentElement.dataset.ready,renderer:canvas.dataset.renderer,frames,time:flock.time,paused,palette,sparse,following:leader.active,count:flock.count,bounds:flock.bounds()})})
resize();setPalette(palette);setPaused(paused);document.documentElement.dataset.ready='true'
