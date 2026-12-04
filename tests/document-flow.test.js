import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleSurface, clamp } from '../src/document-flow.js';

test('a surface crosses from −1 to +1 with neutral depth at viewport center',()=>{
  const top=1500,height=480,vh=800;
  assert.deepEqual(sampleSurface(top-vh,vh,top,height),{phase:-1,local:0,focus:0});
  assert.deepEqual(sampleSurface(top+(height-vh)/2,vh,top,height),{phase:0,local:.5,focus:1});
  assert.deepEqual(sampleSurface(top+height,vh,top,height),{phase:1,local:1,focus:0});
});
test('progress is bounded, monotonic, and identical when scrolling backwards',()=>{
  for(const [vh,height] of [[844,180],[740,480],[720,1800],[390,5200]]){
    const positions=Array.from({length:180},(_,i)=>i*49);
    const forward=positions.map(y=>sampleSurface(y,vh,1100,height));
    const backward=[...positions].reverse().map(y=>sampleSurface(y,vh,1100,height)).reverse();
    assert.deepEqual(forward,backward);
    forward.forEach((v,i)=>{assert.ok(v.local>=0&&v.local<=1&&v.focus>=0&&v.focus<=1);if(i)assert.ok(v.phase>=forward[i-1].phase)});
  }
});
test('a tall archive still changes depth in its middle instead of flattening',()=>{
  const a=sampleSurface(3500,700,1500,5400),b=sampleSurface(3700,700,1500,5400);
  assert.ok(b.phase>a.phase);assert.ok(b.local>a.local);
});
test('out-of-range bounce and jump positions resolve to endpoint states',()=>{
  assert.equal(clamp(-18,0,6400),0);assert.equal(clamp(7000,0,6400),6400);
  assert.equal(sampleSurface(4000,600,100,100).local,1);
});

test('edge scenes finish within the scroll range the visitor can actually reach',()=>{
  const vh=800,limit=6200;
  assert.equal(sampleSurface(0,vh,0,80,limit).local,0);
  assert.equal(sampleSurface(limit-60,vh,limit+vh-60,60,limit).local,0);
  assert.equal(sampleSurface(limit-30,vh,limit+vh-60,60,limit).local,.5);
  assert.equal(sampleSurface(limit,vh,limit+vh-60,60,limit).local,1);
  assert.equal(sampleSurface(limit,vh,limit+vh-440,380,limit).local,1);
});
