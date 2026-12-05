/* Neighbour distance weighting adapted from three.js webgl_gpgpu_birds.html.
 * Copyright © 2010-2026 three.js authors, MIT. See third-party/three-LICENSE.txt.
 * Spatial grid, ribbon field and mouse-leader path are original WildLink work. */
export function createMurmuration(count = 1500, seed = 7041) {
  let randomState=seed>>>0
  const random=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296)
  const positions=new Float32Array(count*3),velocities=new Float32Array(count*3),previous=new Float32Array(count*3)
  const seeds=new Float32Array(count*4),nextVelocity=new Float32Array(count*3)
  const history=Array.from({length:100},()=>[0,0])
  let historyIndex=0,time=0,following=0,leaderX=0,leaderY=0,historyReady=false
  function field(u,t,spread,z) {
    const x=u*2.38+.26*Math.sin(u*3.4+t*.43)
    const slope=1.03*Math.cos(u*2.5+t*.57)+.32*Math.cos(u*5.1-t*.31)
    const width=.12+.11*(.5+.5*Math.sin(u*3.2-t*.4))
    return [x-spread*width*slope*.45,
      .43*Math.sin(u*2.5+t*.57)+.16*Math.sin(u*5.1-t*.31)+spread*width,
      .52*Math.cos(u*2.7-t*.33)+z*.25]
  }
  for(let i=0;i<count;i++) {
    const u=(i+random())/count*2-1
    const spread=(random()+random()+random()-1.5)*1.5
    seeds.set([u,spread,random()*2-1,random()],i*4)
    positions.set(field(u,0,spread,seeds[i*4+2]),i*3)
    velocities.set([.12,Math.cos(u*2.5)*.09,.03],i*3)
  }
  previous.set(positions)
  const radius=.34,radiusSquared=radius*radius,gridScale=1/radius
  const key=(x,y,z)=>(x+32)+(y+32)*64+(z+32)*4096
  function step(delta,leader={active:false,x:0,y:0}) {
    const dt=Math.max(0,Math.min(delta,1/30))
    if(!dt)return
    time+=dt
    following+=(Number(Boolean(leader.active))-following)*(1-Math.exp(-dt*3.2))
    leaderX+=(leader.x-leaderX)*(1-Math.exp(-dt*9))
    leaderY+=(leader.y-leaderY)*(1-Math.exp(-dt*9))
    if(leader.active&&!historyReady) { history.forEach(p=>{p[0]=leaderX;p[1]=leaderY});historyReady=true }
    if(!leader.active&&following<.005)historyReady=false
    historyIndex=(historyIndex+1)%history.length
    history[historyIndex]=[leaderX,leaderY]
    const grid=new Map()
    for(let i=0;i<count;i++) {
      const j=i*3,k=key(Math.floor(positions[j]*gridScale),Math.floor(positions[j+1]*gridScale),Math.floor(positions[j+2]*gridScale))
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(i)
    }
    for(let i=0;i<count;i++) {
      const j=i*3,s=i*4,x=positions[j],y=positions[j+1],z=positions[j+2]
      const u=seeds[s]+Math.sin(time*.68+seeds[s+3]*6.283)*.065
      const target=field(u,time,seeds[s+1],seeds[s+2])
      const lag=Math.floor((seeds[s]+1)*.5*66)
      const past=history[(historyIndex-lag+history.length)%history.length]
      const tx=target[0]*(1-following*.53)+past[0]*following
      const ty=target[1]*(1-following*.18)+past[1]*following
      const tz=target[2]
      let fx=(tx-x)*1.35,fy=(ty-y)*1.35,fz=(tz-z)*.85
      const cx=Math.floor(x*gridScale),cy=Math.floor(y*gridScale),cz=Math.floor(z*gridScale)
      let neighbours=0,sx=0,sy=0,sz=0,ax=0,ay=0,az=0
      for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) {
        const bucket=grid.get(key(cx+dx,cy+dy,cz+dz))
        if(!bucket)continue
        for(const other of bucket) {
          if(other===i)continue
          const k=other*3,dx=positions[k]-x,dy=positions[k+1]-y,dz=positions[k+2]-z
          const distanceSquared=dx*dx+dy*dy+dz*dz
          if(distanceSquared<1e-8||distanceSquared>radiusSquared)continue
          const distance=Math.sqrt(distanceSquared),percent=distanceSquared/radiusSquared
          // Port of the MIT example's three distance bands; no predator force.
          if(percent<.045) {
            const weight=Math.min(4,.045/percent-1)
            sx-=dx/distance*weight;sy-=dy/distance*weight;sz-=dz/distance*weight
          } else if(percent<.48) {
            const weight=1-Math.cos((percent-.045)/.435*Math.PI*2)*.5
            ax+=velocities[k]*weight;ay+=velocities[k+1]*weight;az+=velocities[k+2]*weight
          } else {
            const weight=Math.cos((percent-.48)/.52*Math.PI*2)*.5
            ax+=dx*weight*.12;ay+=dy*weight*.12;az+=dz*weight*.12
          }
          neighbours++
          if(neighbours>=28)break
        }
      }
      fx+=sx*.018+ax/Math.max(1,neighbours)*.3
      fy+=sy*.018+ay/Math.max(1,neighbours)*.3
      fz+=sz*.018+az/Math.max(1,neighbours)*.3
      const flow=time*.8+seeds[s+3]*6.283
      fx+=Math.cos(flow+y*2)*.09;fy+=Math.sin(flow*.8+x*1.4)*.1
      let vx=velocities[j]*Math.exp(-dt*1.28)+fx*dt
      let vy=velocities[j+1]*Math.exp(-dt*1.28)+fy*dt
      let vz=velocities[j+2]*Math.exp(-dt*1.28)+fz*dt
      const speed=Math.hypot(vx,vy,vz),limit=1.7
      if(speed>limit){vx*=limit/speed;vy*=limit/speed;vz*=limit/speed}
      nextVelocity.set([vx,vy,vz],j)
    }
    previous.set(positions)
    velocities.set(nextVelocity)
    for(let j=0;j<positions.length;j++)positions[j]+=velocities[j]*dt
  }
  function bounds(){let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(let j=0;j<positions.length;j+=3){minX=Math.min(minX,positions[j]);maxX=Math.max(maxX,positions[j]);minY=Math.min(minY,positions[j+1]);maxY=Math.max(maxY,positions[j+1])};return {minX,maxX,minY,maxY}}
  return {positions,velocities,previous,seeds,count,step,bounds,get time(){return time},get following(){return following}}
}
