import test from 'node:test'
import assert from 'node:assert/strict'
import { makeLightParticles } from '../light-renderer.js'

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
