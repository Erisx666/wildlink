import test from 'node:test'
import assert from 'node:assert/strict'
import {createMurmuration} from '../murmuration-core.js'

test('murmuration is deterministic, moves continuously and stays finite',()=>{
  const a=createMurmuration(160,42),b=createMurmuration(160,42)
  const initial=Array.from(a.positions)
  for(let step=0;step<600;step++){a.step(1/30);b.step(1/30)}
  assert.deepEqual(a.positions,b.positions)
  assert.notDeepEqual(Array.from(a.positions),initial)
  assert.ok(a.positions.every(v=>Number.isFinite(v)&&Math.abs(v)<5))
  for(let i=0;i<a.velocities.length;i+=3)assert.ok(Math.hypot(...a.velocities.subarray(i,i+3))<1.701)
})

test('mouse leader translates a broad flock without teleporting or collapsing it',()=>{
  const flock=createMurmuration(220,42)
  const first=flock.positions.slice()
  flock.step(1/30,{active:true,x:1.5,y:.7})
  assert.ok(flock.positions.every((v,i)=>Math.abs(v-first[i])<.057))
  for(let step=0;step<600;step++)flock.step(1/30,{active:true,x:1.5,y:.7})
  let x=0,y=0;for(let j=0;j<flock.positions.length;j+=3){x+=flock.positions[j];y+=flock.positions[j+1]}
  assert.ok(x/flock.count>1.1)
  assert.ok(y/flock.count>.3)
  assert.ok(flock.bounds().maxX-flock.bounds().minX>1.5)
  for(let step=0;step<600;step++)flock.step(1/30)
  assert.ok(flock.following<.001)
})
