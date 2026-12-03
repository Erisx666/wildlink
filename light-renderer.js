// An original volumetric study: one small light, with the memory of flight.
export function makeLightParticles(count = 16000, seed = 7041) {
  let state = seed >>> 0
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const data = new Float32Array(count * 8)
  for (let i = 0; i < count; i++) {
    const theta = random() * Math.PI * 2
    const elevation = Math.acos(random() * 2 - 1)
    const radius = Math.pow(random(), .65) * .7
    const orb = [Math.sin(elevation) * Math.cos(theta) * radius, Math.cos(elevation) * radius, Math.sin(elevation) * Math.sin(theta) * radius]
    let x, y, z
    const part = random()
    if (part < .78) {
      const side = random() > .5 ? 1 : -1
      const span = Math.pow(random(), .85)
      const chord = (random() + random() - 1)
      x = side * (.06 + span * 2.2)
      y = .16 + Math.sin(span * Math.PI * .9) * .45 - span * .4 + chord * (.43 * (1 - span) + .045) + Math.sin(span*5+side*.8)*.045
      z = Math.sin(span * Math.PI) * .3 + chord * .32 + (random() - .5) * .12
    } else if (part < .94) {
      const along = random()
      x = Math.sin(along * Math.PI) * .075 + (random() + random() - 1) * .16
      y = -.32 + along * .77
      z = (random() + random() - 1) * .2 + .12
    } else {
      const tail = random()
      x = (random() - .5) * (.12 + tail * .5)
      y = -.24 - tail * .38
      z = -.1 + random() * .15
    }
    data.set([...orb, x, y, z, random(), random()], i * 8)
  }
  return data
}

const POINT_VERTEX = `#version 300 es
precision highp float;
in vec3 aOrb;
in vec3 aFlight;
in vec2 aSeed;
uniform float uTime;
uniform float uMorph;
uniform float uScale;
uniform float uDpr;
uniform float uTouch;
uniform vec2 uAspect;
uniform vec2 uPointer;
out float vLight;
out float vWarmth;
out float vDepth;
void main() {
  vec3 bird=aFlight;
  float wing=pow(abs(bird.x)/2.3,1.35);
  bird.y += wing*(sin(uTime*.73)*.17);
  bird.z += wing*sin(uTime*.73+.5)*.18;
  vec3 p=mix(aOrb,bird,uMorph);
  float flow=uTime*.17+aSeed.x*6.283;
  p += vec3(sin(flow+p.y*2.),cos(flow*.81+p.x*2.),sin(flow*.6+p.z))*mix(.045,.028,uMorph);
  float turn=sin(uTime*.12)*.15+uPointer.x*.12;
  p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
  float bank=sin(uTime*.23)*.035+uPointer.x*.025;
  p.xy=mat2(cos(bank),-sin(bank),sin(bank),cos(bank))*p.xy;
  p.xy += uPointer*.035;
  p *= 1.+sin(uTime*.64)*.025+uTouch*.025;
  float perspective=3./(3.-p.z*.38);
  gl_Position=vec4(p.xy*perspective*uAspect*uScale,0.,1.);
  float rare=pow(aSeed.y,52.);
  gl_PointSize=(1.25+aSeed.x*1.3+rare*2.2+max(0.,-.1-p.z)*1.6)*uDpr;
  vLight=(.055+rare*.4)*(1.+p.z*.27)*( .88+.12*sin(uTime*.6+aSeed.x*21.));
  vWarmth=aSeed.x;
  vDepth=p.z;
}`

const POINT_FRAGMENT = `#version 300 es
precision highp float;
in float vLight;
in float vWarmth;
in float vDepth;
uniform vec3 uColor;
out vec4 frag;
void main() {
  vec2 uv=gl_PointCoord*2.-1.;
  float r=dot(uv,uv);
  if(r>1.) discard;
  float light=exp(-r*4.2)*vLight;
  vec3 pearl=vec3(.97,.965,.91);
  vec3 tint=mix(uColor,pearl,.12+pow(vWarmth,6.)*.7);
  frag=vec4(tint*light,light);
}`

const FULL_VERTEX = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`

const BLUR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uStep;
out vec4 frag;
void main(){
  vec4 c=texture(uImage,vUv)*.227027;
  c+=(texture(uImage,vUv+uStep*1.384615)+texture(uImage,vUv-uStep*1.384615))*.316216;
  c+=(texture(uImage,vUv+uStep*3.230769)+texture(uImage,vUv-uStep*3.230769))*.070270;
  frag=c;
}`

const COMPOSITE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uImage;
uniform sampler2D uBloom;
uniform vec2 uStep;
uniform float uDesktop;
uniform float uMorph;
uniform float uTime;
uniform vec3 uColor;
uniform vec2 uProjection;
out vec4 frag;
void main(){
  vec4 base=texture(uImage,vUv);
  vec4 halo=texture(uBloom,vUv)*.227027;
  halo+=(texture(uBloom,vUv+uStep*1.384615)+texture(uBloom,vUv-uStep*1.384615))*.316216;
  halo+=(texture(uBloom,vUv+uStep*3.230769)+texture(uBloom,vUv-uStep*3.230769))*.070270;
  vec2 xy=(vUv*2.-1.)/uProjection;
  float span=abs(xy.x)/2.25;
  float taper=exp(-pow(span,6.)*2.3);
  float bow=.11+sin(span*2.8)*.43-span*.3;
  bow+=sin(uTime*.73)*pow(span,1.35)*.16;
  float veil=0.;
  float thread=0.;
  for(int i=0;i<7;i++){
    float f=float(i)/6.;
    float line=bow+(f-.5)*(.38-.19*min(span,1.));
    line+=sin(xy.x*2.7+f*4.5+uTime*.13)*.043;
    float dist=xy.y-line;
    float sweep=.48+.52*sin(xy.x*2.2+f*2.7+uTime*.21);
    veil+=exp(-pow(dist/(.055+f*.016),2.))*taper*sweep*.045;
    thread+=exp(-pow(dist/.006,2.))*taper*sweep*.024;
  }
  float core=exp(-dot(xy,xy)*35.);
  float orb=exp(-dot(xy,xy)*9.)*.33+exp(-dot(xy,xy)*55.)*.22;
  float flight=veil+thread+core*.16;
  float density=mix(orb,flight,uMorph);
  float haze=exp(-dot(xy,xy)*2.3)*.025;
  vec3 pearl=mix(uColor,vec3(.99,.98,.92),.48);
  vec3 radiance=pearl*(density*3.6+haze*1.3)+uColor*halo.rgb*.5;
  radiance+=base.rgb*.16;
  float alpha=clamp(density*3.0+haze*1.3+halo.a*.18+base.a*.08,0.,.76);
  frag=vec4(min(radiance,vec3(alpha)),alpha);
}`

export function createLivingLight(canvas, { desktop = false, reducedMotion = false, still = null } = {}) {
  const particles = makeLightParticles(desktop ? 18000 : 36000)
  let color = [.63, .79, .77]
  let targetColor = [...color]
  let pointer = [0, 0]
  let touch = 0
  let lastTouch = -100
  let frame = null
  let lastFrame = 0
  let elapsed = 0
  let active = true
  let paused = false
  let morph = 0
  let gl
  try { gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }) } catch { /* The same geometry has a 2D fallback. */ }
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
  let draw, resize, dispose

  if (gl) {
    function program(vertex, fragment) {
      const result = gl.createProgram()
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
        gl.attachShader(result, shader)
        gl.deleteShader(shader)
      }
      gl.linkProgram(result)
      if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result))
      return result
    }
    const points = program(POINT_VERTEX, POINT_FRAGMENT)
    const blur = program(FULL_VERTEX, BLUR_FRAGMENT)
    const composite = program(FULL_VERTEX, COMPOSITE_FRAGMENT)
    const uniforms = (p, names) => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(p, name)]))
    const p = uniforms(points, ['uTime','uMorph','uScale','uDpr','uTouch','uAspect','uPointer','uColor'])
    const b = uniforms(blur, ['uImage','uStep'])
    const c = uniforms(composite, ['uImage','uBloom','uStep','uDesktop','uMorph','uTime','uColor','uProjection'])
    const buffer = gl.createBuffer()
    const vao = gl.createVertexArray()
    const emptyVao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, particles, gl.STATIC_DRAW)
    for (const [name, size, offset] of [['aOrb',3,0],['aFlight',3,12],['aSeed',2,24]]) {
      const location = gl.getAttribLocation(points, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset)
    }
    const targets = [0, 1].map(() => {
      const texture = gl.createTexture()
      const fbo = gl.createFramebuffer()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      return { texture, fbo }
    })
    let dpr = 1
    resize = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, desktop ? 1.5 : 1.75)
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
      for (const { texture, fbo } of targets) {
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('无法创建光场缓冲区')
      }
    }
    draw = () => {
      const aspect = canvas.width / canvas.height
      const scale = desktop ? .46 : .42
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[0].fbo)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE)
      gl.useProgram(points)
      gl.bindVertexArray(vao)
      gl.uniform1f(p.uTime, elapsed)
      gl.uniform1f(p.uMorph, morph)
      gl.uniform1f(p.uScale, scale)
      gl.uniform1f(p.uDpr, dpr * Math.max(.8, Math.min(canvas.width,canvas.height)/dpr/410))
      gl.uniform1f(p.uTouch, touch)
      gl.uniform2f(p.uAspect, Math.min(1,1/aspect),Math.min(1,aspect))
      gl.uniform2f(p.uPointer, pointer[0],pointer[1])
      gl.uniform3fv(p.uColor, color)
      gl.drawArrays(gl.POINTS,0,particles.length/8)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(emptyVao)
      gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1].fbo)
      gl.useProgram(blur)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,targets[0].texture)
      gl.uniform1i(b.uImage,0)
      gl.uniform2f(b.uStep,3/canvas.width,0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.useProgram(composite)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,targets[0].texture)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,targets[1].texture)
      gl.uniform1i(c.uImage,0)
      gl.uniform1i(c.uBloom,1)
      gl.uniform2f(c.uStep,0,3/canvas.height)
      gl.uniform1f(c.uDesktop,desktop ? 1 : 0)
      gl.uniform1f(c.uMorph,morph)
      gl.uniform1f(c.uTime,elapsed)
      gl.uniform3fv(c.uColor,color)
      gl.uniform2f(c.uProjection,Math.min(1,1/aspect)*scale,Math.min(1,aspect)*scale)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
    dispose = () => {
      targets.forEach(({texture,fbo}) => { gl.deleteTexture(texture); gl.deleteFramebuffer(fbo) })
      gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); gl.deleteVertexArray(emptyVao)
      ;[points,blur,composite].forEach((program) => gl.deleteProgram(program))
    }
    canvas.dataset.renderer = 'webgl2'
  } else {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('这个设备暂时无法绘制微光')
    resize = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.height = rect.height * Math.min(window.devicePixelRatio || 1, 1.5)
    }
    draw = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height)
      const scale = Math.min(canvas.width,canvas.height) * (desktop ? .33 : .26)
      ctx.globalCompositeOperation = 'lighter'
      const tint = color.map((v) => Math.round(v*255)).join(',')
      for (let i=0;i<particles.length;i+=32) {
        const x=particles[i]*(1-morph)+particles[i+3]*morph
        const y=particles[i+1]*(1-morph)+particles[i+4]*morph
        const z=particles[i+2]*(1-morph)+particles[i+5]*morph
        ctx.fillStyle=`rgba(${tint},${.045+particles[i+7]*.07})`
        ctx.beginPath();ctx.arc(canvas.width/2+x*scale,canvas.height/2-y*scale,1.1+Math.max(0,z),0,Math.PI*2);ctx.fill()
      }
    }
    dispose = () => {}
    canvas.dataset.renderer = 'canvas2d'
  }

  function tick(timestamp) {
    frame = null
    if (!active) return
    if (timestamp-lastFrame >= 1000/30) {
      const delta = Math.min((timestamp-lastFrame)/1000,.05)
      lastFrame = timestamp
      if (!paused && !reducedMotion && !still) elapsed += delta
      const cycle = .5-.5*Math.cos(Math.max(0,elapsed-2)*.19)
      const responding = Math.max(0,1-(elapsed-lastTouch)/7)
      const targetMorph = still === 'bird' ? 1 : still === 'orb' ? 0 : reducedMotion ? .38 : Math.max(Math.pow(cycle,1.6),responding*.85,touch*.6)
      morph += (targetMorph-morph)*Math.min(1,delta*1.8)
      if (still) morph=targetMorph
      color = color.map((v,i)=>v+(targetColor[i]-v)*Math.min(1,delta*.65))
      draw()
      canvas.dataset.form = morph < .2 ? 'light' : morph > .8 ? 'flight' : 'forming'
      if ((reducedMotion || paused || still) && Math.abs(targetMorph-morph)<.001 && color.every((v,i)=>Math.abs(v-targetColor[i])<.001)) return
    }
    frame=requestAnimationFrame(tick)
  }
  const observer = new ResizeObserver(() => { resize(); if (!frame && active) frame=requestAnimationFrame(tick) })
  observer.observe(canvas)
  resize()
  frame=requestAnimationFrame(tick)
  return {
    setColor(hex) { if (!/^#[\da-f]{6}$/i.test(hex)) return; targetColor=[1,3,5].map((i)=>parseInt(hex.slice(i,i+2),16)/255); if (!frame && active) frame=requestAnimationFrame(tick) },
    setPointer(x,y,proximity) { pointer=[clamp(x,-1,1),clamp(y,-1,1)];touch=clamp(proximity,0,1);if(!frame&&active)frame=requestAnimationFrame(tick) },
    respond() { lastTouch=elapsed;if(!frame&&active)frame=requestAnimationFrame(tick) },
    setPaused(value) { paused=value },
    setActive(value) { active=value;if(!value&&frame){cancelAnimationFrame(frame);frame=null}else if(value&&!frame){lastFrame=performance.now();frame=requestAnimationFrame(tick)} },
    destroy() { active=false;if(frame)cancelAnimationFrame(frame);observer.disconnect();dispose() },
  }
}
