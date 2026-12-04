import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {canvasPixelRatio, autoModelAllowed, depthAmplitude} from '../src/display-budget.js';

test('high-density phones, tablets and large monitors stay within their GPU budgets', () => {
  for (const [w,h,dpr,touch] of [[360,240,3,true],[430,290,4,true],[834,640,2,true],[1440,900,2,false],[2560,1440,2,false]]) {
    const ratio=canvasPixelRatio(w,h,dpr,touch);
    assert.ok(ratio>0 && ratio<=dpr);
    assert.ok(w*h*ratio*ratio <= (touch?640_000:1_600_000)+1);
  }
});
test('data saver, very slow networks and low-memory devices keep the model opt-in', () => {
  assert.ok(autoModelAllowed({}));
  assert.ok(autoModelAllowed({deviceMemory:8,connection:{effectiveType:'4g'}}));
  assert.equal(autoModelAllowed({connection:{saveData:true}}),false);
  assert.equal(autoModelAllowed({connection:{effectiveType:'2g'}}),false);
  assert.equal(autoModelAllowed({deviceMemory:2}),false);
});
test('motion scales with both dimensions and avoids a breakpoint jump on rotation', () => {
  for(const [w,h] of [[320,568],[360,800],[390,844],[844,390],[768,1024],[1024,768],[1366,768],[1440,900],[2560,1440]]) {
    const a=depthAmplitude(w,h,true);
    assert.ok(a>=.48 && a<=.8); assert.ok(depthAmplitude(w,h,false)>=a);
    assert.ok(Math.abs(a-depthAmplitude(w+1,h,true))<.01);
  }
  assert.ok(depthAmplitude(844,390,true)<depthAmplitude(1024,768,true));
});
test('every actual portfolio illustration has intrinsic sizes and local density choices',()=>{
  const load=p=>readFileSync(new URL(p,import.meta.url),'utf8');
  const html=load('../index.html')+load('../sections/work.html');
  const imgs=html.match(/<img\s[^>]+>/g);
  assert.equal(imgs.length,5);
  for(const tag of imgs){
    for(const attr of ['src','srcset','sizes','width','height']) assert.match(tag,new RegExp(`\\s${attr}="[^\"]+"`));
    const srcset=tag.match(/srcset="([^"]+)"/)[1];
    const entries=srcset.split(', ');assert.ok(entries.length>=3);
    for(const row of entries){const [path,width]=row.split(' ');assert.match(width,/^\d+w$/);assert.ok(existsSync(new URL(`../public${path}`,import.meta.url)),path);}
  }
  assert.match(html,/viewport-fit=cover/);assert.doesNotMatch(html,/maximum-scale|user-scalable=no/);
});
