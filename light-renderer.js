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

// One lead bird and five companions, arranged in depth rather than a flat row.
export function flightPose(time, index = 0, flock = false) {
  const formation = [[0,-.05,.58,0],[-1.55,.62,.27,1.2],[1.48,.58,.31,3.6],[-1.02,-.86,.4,2.7],[1.42,-.94,.29,4.3],[.18,1.12,.21,5.6]]
  const [x,y,size,phase] = flock ? formation[index] : [0,0,.91,0]
  return { x:x+Math.sin(time*.57+phase)*.1*size, y:y+Math.sin(time*.83+phase)*.11*size,
    size, phase, bank:Math.sin(time*.71+phase)*.085, flap:Math.sin(time*4.6+phase)*.53 }
}

const FLIGHT_GLSL = `
float bankAt(float t,float phase){return sin(t*.71+phase)*.085;}
vec2 rotate(vec2 p,float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c)*p;}
float flapAt(float t,float phase){return sin(t*4.6+phase)*.53;}
`

const POINT_VERTEX = `#version 300 es
precision highp float;
in vec3 aOrb;
in vec3 aFlight;
in vec2 aSeed;
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uTouch;
uniform vec2 uAspect;
uniform vec2 uPointer;
uniform vec4 uBirds[6];
out float vLight;
out float vWarmth;
${FLIGHT_GLSL}
void main() {
  vec4 bird=uBirds[gl_InstanceID];
  vec3 p=aFlight;
  float wing=pow(abs(p.x)/2.3,1.35);
  p.y+=wing*flapAt(uTime,bird.w);
  p.z+=wing*cos(uTime*4.6+bird.w)*.24;
  float flow=uTime*.63+aSeed.x*6.283;
  p+=vec3(sin(flow+p.y*2.),cos(flow*.81+p.x*2.),sin(flow*.6+p.z))*.024;
  p.xy=rotate(p.xy,bankAt(uTime,bird.w)+uPointer.x*.025);
  p.xy=p.xy*bird.z+bird.xy+uPointer*.025;
  gl_Position=vec4(p.xy*uAspect*uScale,0.,1.);
  float rare=pow(aSeed.y,52.);
  gl_PointSize=(1.1+aSeed.x+rare*1.8)*uDpr*sqrt(bird.z);
  vLight=(.045+rare*.28)*(.8+bird.z*.2);
  vWarmth=aSeed.x;
}`

const POINT_FRAGMENT = `#version 300 es
precision highp float;
in float vLight;
in float vWarmth;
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
uniform float uClear;
uniform float uTime;
uniform vec3 uColor;
uniform vec2 uProjection;
uniform vec2 uPointer;
uniform vec4 uBirds[6];
uniform int uCount;
uniform float uTrails;
out vec4 frag;
${FLIGHT_GLSL}
// Narrow luminous filaments sit inside a translucent dark rim. The rim follows
// the bird, so busy/white wallpapers need neither screen capture nor a panel.
vec4 birdLight(vec2 world,vec4 bird,float t,float age){
  vec2 xy=(world-bird.xy-uPointer*.025)/bird.z;
  xy=rotate(xy,-bankAt(t,bird.w)-uPointer.x*.025);
  xy.y+=age*.32;
  xy.x+=age*.07;
  if(abs(xy.x)>2.65||abs(xy.y)>1.6)return vec4(0.);
  float span=abs(xy.x)/2.25;
  float taper=exp(-pow(span,6.)*2.3);
  float bow=.11+sin(span*2.8)*.43-span*.3;
  bow+=flapAt(t,bird.w)*pow(span,1.35);
  float veil=0.,thread=0.;
  for(int i=0;i<5;i++){
    float f=float(i)/4.;
    float line=bow+(f-.5)*(.29-.14*min(span,1.));
    line+=sin(xy.x*2.7+f*4.5+t*.43)*.028;
    float dist=xy.y-line;
    float sweep=.65+.35*sin(xy.x*2.2+f*2.7+t*.61);
    veil+=exp(-pow(dist/(.04+f*.012),2.))*taper*sweep*.085;
    thread+=exp(-pow(dist/.009,2.))*taper*sweep*.065;
  }
  float body=exp(-pow(xy.x/.1,2.)-pow((xy.y+.02)/.29,2.));
  float core=exp(-dot(xy-vec2(0.,.1),xy-vec2(0.,.1))*65.);
  float density=veil+thread+body*.19+core*.08;
  float lightAlpha=1.-exp(-density*mix(3.5,5.8,uClear));
  vec3 pearl=mix(uColor,vec3(1.,.99,.94),.28+min(thread*1.2,.36));
  float contour=exp(-pow((xy.y-bow)/.19,2.))*taper+body*.38;
  float rim=clamp(contour*.48*uClear,0.,.5);
  float alpha=lightAlpha+rim*(1.-lightAlpha);
  vec3 rgb=pearl*lightAlpha+vec3(.012,.022,.03)*rim*(1.-lightAlpha);
  return vec4(rgb,alpha);
}
void main(){
  vec2 world=(vUv*2.-1.)/uProjection;
  vec4 result=vec4(0.);
  // The previous wing poses dissolve within 0.36 seconds, with no persistent
  // framebuffer accumulation or rectangular haze around the desktop window.
  for(int i=0;i<6;i++){
    if(i>=uCount)break;
    for(int j=3;j>=0;j--){
      float age=float(j)*.12;
      vec4 bird=birdLight(world,uBirds[i],uTime-age,age);
      float weight=j==0?1.:uTrails*(j==1?.17:j==2?.085:.035);
      bird*=weight;
      result=bird+result*(1.-bird.a);
    }
  }
  vec4 halo=texture(uBloom,vUv)*.227027;
  halo+=(texture(uBloom,vUv+uStep*1.384615)+texture(uBloom,vUv-uStep*1.384615))*.316216;
  halo+=(texture(uBloom,vUv+uStep*3.230769)+texture(uBloom,vUv-uStep*3.230769))*.070270;
  vec4 base=texture(uImage,vUv);
  float sparkleAlpha=clamp(halo.a*.17+base.a*.11,0.,.2);
  vec3 sparkle=min(uColor*halo.rgb*.25+base.rgb*.15,vec3(sparkleAlpha));
  result.rgb+=sparkle*(1.-result.a);
  result.a+=sparkleAlpha*(1.-result.a);
  frag=vec4(min(result.rgb,vec3(result.a)),result.a);
}`

export function createLivingLight(canvas, { desktop = false, reducedMotion = false, still = null, flock = false, definition = desktop, phase = 0, forceCanvas = false } = {}) {
  const particles = makeLightParticles(desktop ? 9000 : 14000)
  let color = [.63, .79, .77]
  let targetColor = [...color]
  let pointer = [0, 0]
  let touch = 0
  let frame = null
  let lastFrame = 0
  let elapsed = Number.isFinite(phase) ? phase : 0
  let active = true
  let paused = false
  let gl
  try { if(!forceCanvas)gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' }) } catch { /* The same geometry has a 2D fallback. */ }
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
    const p = uniforms(points, ['uTime','uScale','uDpr','uTouch','uAspect','uPointer','uColor','uBirds[0]'])
    const b = uniforms(blur, ['uImage','uStep'])
    const c = uniforms(composite, ['uImage','uBloom','uStep','uClear','uTime','uColor','uProjection','uBirds[0]','uCount','uPointer','uTrails'])
    const buffer = gl.createBuffer()
    const vao = gl.createVertexArray()
    const emptyVao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, particles, gl.STATIC_DRAW)
    for (const [name, size, offset] of [['aOrb',3,0],['aFlight',3,12],['aSeed',2,24]]) {
      const location = gl.getAttribLocation(points, name)
      if (location < 0) continue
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
      const scale = flock ? .37 : desktop ? .46 : .42
      const birds = Array.from({length:flock?6:1},(_,i)=>flightPose(elapsed,i,flock))
      const birdUniforms = new Float32Array(24)
      birds.forEach((bird,i)=>birdUniforms.set([bird.x,bird.y,bird.size,bird.phase],i*4))
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[0].fbo)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE)
      gl.useProgram(points)
      gl.bindVertexArray(vao)
      gl.uniform1f(p.uTime, elapsed)
      gl.uniform1f(p.uScale, scale)
      gl.uniform1f(p.uDpr, dpr * Math.max(.8, Math.min(canvas.width,canvas.height)/dpr/410))
      gl.uniform1f(p.uTouch, touch)
      gl.uniform2f(p.uAspect, Math.min(1,1/aspect),Math.min(1,aspect))
      gl.uniform2f(p.uPointer, pointer[0],pointer[1])
      gl.uniform3fv(p.uColor, color)
      gl.uniform4fv(p['uBirds[0]'],birdUniforms)
      gl.drawArraysInstanced(gl.POINTS,0,particles.length/8,birds.length)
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
      gl.uniform1f(c.uClear,definition ? 1 : 0)
      gl.uniform1i(c.uCount,birds.length)
      gl.uniform4fv(c['uBirds[0]'],birdUniforms)
      gl.uniform2fv(c.uPointer,pointer)
      gl.uniform1f(c.uTrails,reducedMotion ? 0 : 1)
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
      const scale=Math.min(canvas.width,canvas.height)*(flock?.185:desktop?.23:.21)
      const tint=color.map(v=>Math.round(v*255)).join(',')
      for(let birdIndex=0;birdIndex<(flock?6:1);birdIndex++) {
        const bird=flightPose(elapsed,birdIndex,flock)
        for(let ghost=reducedMotion?0:3;ghost>=0;ghost--) {
          const age=ghost*.12,t=elapsed-age
          ctx.save();ctx.translate(canvas.width/2+bird.x*scale,canvas.height/2-bird.y*scale)
          ctx.rotate(-flightPose(t,birdIndex,flock).bank)
          ctx.scale(bird.size*scale,-bird.size*scale)
          const opacity=ghost===0?1:ghost===1?.17:ghost===2?.085:.035
          for(let line=0;line<5;line++) {
            ctx.beginPath()
            for(let step=0;step<=100;step++) {
              const x=(step/100*2-1)*2.25,span=Math.abs(x)/2.25
              const y=.11+Math.sin(span*2.8)*.43-span*.3+Math.sin(t*4.6+bird.phase)*.53*Math.pow(span,1.35)+(line/4-.5)*(.29-.14*span)-age*.32
              if(step===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
            }
            ctx.lineWidth=.027;ctx.strokeStyle=`rgba(${tint},${opacity*.8})`
            ctx.shadowColor=definition?'rgba(0,10,18,.9)':`rgba(${tint},.4)`
            ctx.shadowBlur=definition?2:6;ctx.stroke()
          }
          ctx.restore()
        }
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
      color = color.map((v,i)=>v+(targetColor[i]-v)*Math.min(1,delta*.65))
      draw()
      canvas.dataset.form = 'flight'
      canvas.dataset.flock = String(flock)
      canvas.dataset.definition = definition ? 'clear' : 'soft'
      canvas.dataset.flightTime = elapsed.toFixed(3)
      if ((reducedMotion || paused || still) && color.every((v,i)=>Math.abs(v-targetColor[i])<.001)) return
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
    respond() {if(!frame&&active)frame=requestAnimationFrame(tick) },
    setFlock(value) { flock=Boolean(value);if(!frame&&active)frame=requestAnimationFrame(tick) },
    setDefinition(value) { definition=Boolean(value);if(!frame&&active)frame=requestAnimationFrame(tick) },
    setPaused(value) { paused=Boolean(value);if(!frame&&active){lastFrame=performance.now();frame=requestAnimationFrame(tick)} },
    setActive(value) { active=value;if(!value&&frame){cancelAnimationFrame(frame);frame=null}else if(value&&!frame){lastFrame=performance.now();frame=requestAnimationFrame(tick)} },
    destroy() { active=false;if(frame)cancelAnimationFrame(frame);observer.disconnect();dispose() },
  }
}
