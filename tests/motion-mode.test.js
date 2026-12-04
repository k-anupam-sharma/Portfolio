import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMotion,normalizeMotionChoice} from '../src/motion-mode.js';
test('automatic motion stays active with and without a system motion preference',()=>{
  assert.equal(resolveMotion('auto',false).mode,'full');
  assert.equal(resolveMotion('auto',true).mode,'gentle');
  assert.ok(resolveMotion('auto',true).strength>0);
});
test('a visitor can override the system, pause or restore motion',()=>{
  for(const system of [true,false]) {
    assert.equal(resolveMotion('full',system).strength,1);
    assert.equal(resolveMotion('gentle',system).mode,'gentle');
    assert.equal(resolveMotion('off',system).strength,0);
  }
  assert.equal(normalizeMotionChoice('on'),'full');
  assert.equal(normalizeMotionChoice('off'),'off');
  assert.equal(normalizeMotionChoice(null),'auto');
  assert.equal(normalizeMotionChoice('other'),'auto');
});
