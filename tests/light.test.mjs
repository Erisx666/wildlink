import test from 'node:test'
import assert from 'node:assert/strict'
import { makeLightParticles, flightPose } from '../light-renderer.js'

test('light geometry is reproducible and stays finite during every morph', () => {
  const geometry = makeLightParticles(2500, 42)
  assert.deepEqual(geometry, makeLightParticles(2500, 42))
  assert.equal(geometry.length, 2500*8)
  for(let i=0;i<geometry.length;i+=8) {
    for(const morph of [0,.25,.5,.75,1]) {
      for(let axis=0;axis<3;axis++) {
        const value=geometry[i+axis]*(1-morph)+geometry[i+axis+3]*morph
        assert.ok(Number.isFinite(value))
        assert.ok(Math.abs(value)<2.5)
      }
    }
  }
})

test('an indistinct orb opens into a wide flight gesture, not a detailed species icon', () => {
  const geometry=makeLightParticles(4000)
  let orb=0, wing=0, height=0
  for(let i=0;i<geometry.length;i+=8) {
    orb=Math.max(orb,Math.abs(geometry[i]))
    wing=Math.max(wing,Math.abs(geometry[i+3]))
    height=Math.max(height,Math.abs(geometry[i+4]))
  }
  assert.ok(orb<=.71)
  assert.ok(wing>orb*2.5)
  assert.ok(height<1)
})


test('flight keeps moving through the entire cycle with depth and independent wingbeats', () => {
  const phases=new Set(),sizes=new Set()
  for(let i=0;i<6;i++) {
    let low=Infinity,high=-Infinity
    for(let frame=0;frame<100;frame++) {
      const pose=flightPose(frame/30,i,true)
      assert.ok(Object.values(pose).every(Number.isFinite))
      assert.ok(Math.abs(pose.x)+pose.size*2.5<3.5)
      assert.ok(Math.abs(pose.y)+pose.size*1.4<2)
      low=Math.min(low,pose.flap);high=Math.max(high,pose.flap)
      phases.add(pose.phase);sizes.add(pose.size)
    }
    assert.ok(high-low>1,'each bird has a visible wingbeat within 3.3 seconds')
  }
  assert.equal(phases.size,6)
  assert.equal(sizes.size,6)
  assert.ok(flightPose(0).size>flightPose(0,0,true).size)
})
