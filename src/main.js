import Lenis from 'lenis';
import { autoModelAllowed } from './display-budget.js';
import { createCoverStory } from './cover-story.js';
import { createDocumentFlow } from './document-flow.js';
import { installFieldArt } from './field-art.js';
import { initRecords } from './records.js';
const $ = (s) => document.querySelector(s);
initRecords();installFieldArt();
const reduceQuery=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover: hover) and (pointer: fine)');
let paused=false;try{paused=localStorage.getItem('kas-motion')==='off';}catch{/* Storage is optional. */}
let calm=reduceQuery.matches || paused, lenis=null, frame=0;
const cursor=$('#cursor-gizmo'), stage=$('.scene-stage'), poster=$('#scene-poster'), host=$('#model-host'), inspect=$('#inspect'), status=$('#model-status'), actions=$('#model-actions');
let drawing=null, loading=false, userClosed=false, cursorSeen=false, mx=0,my=0,cx=0,cy=0;
let story,flow;
const onLayout=()=>{
  lenis?.resize();flow?.invalidate();
  if(calm)flow?.render();
};
function loop(t){
  lenis?.raf(t);flow.render();
  if(cursorSeen&&fine.matches&&!calm){cx+=(mx-cx)*.25;cy+=(my-cy)*.25;cursor.style.transform=`translate3d(${cx+13}px,${cy+14}px,0)`;cursor.style.display='block';}
  frame=requestAnimationFrame(loop);
}
function startLoop(){cancelAnimationFrame(frame);if(!document.hidden&&!calm)frame=requestAnimationFrame(loop)}
function applyMotion(){
  calm=reduceQuery.matches||paused;document.body.classList.toggle('nomotion',calm);
  const toggle=$('#motion-toggle');toggle.textContent=calm?'Motion: off':'Motion: on';toggle.setAttribute('aria-pressed',String(calm));
  toggle.setAttribute('aria-label',reduceQuery.matches?'Motion off: system reduced-motion preference':(calm?'Turn motion on':'Turn motion off'));toggle.disabled=reduceQuery.matches;
  lenis?.destroy();lenis=calm?null:new Lenis({autoRaf:false,autoResize:false,smoothWheel:true,lerp:.12,syncTouch:false,anchors:false});
  if(calm){cursor.style.display='none';poster.style.transform='none'}
  drawing?.setReducedMotion(calm);story.enable();onLayout();flow.setMode();startLoop();
}
$('#motion-toggle').addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('kas-motion',paused?'off':'on')}catch{}applyMotion()});
reduceQuery.addEventListener('change',applyMotion);
document.addEventListener('visibilitychange',startLoop);
window.addEventListener('scroll',()=>{if(calm)flow?.render()},{passive:true});
window.addEventListener('resize',()=>{story.invalidate();onLayout()},{passive:true});
document.addEventListener('toggle',onLayout,true);
document.addEventListener('portfolio:layout',onLayout);
window.addEventListener('pointermove',e=>{if(!fine.matches||calm||e.pointerType==='touch')return;mx=e.clientX;my=e.clientY;if(!cursorSeen){cx=mx;cy=my}cursorSeen=true},{passive:true});document.documentElement.addEventListener('pointerleave',()=>{cursorSeen=false;cursor.style.display='none'});
stage.addEventListener('pointermove',e=>{if(calm||drawing||!fine.matches||e.pointerType==='touch')return;const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;poster.style.transform=`rotateY(${x*9}deg) rotateX(${-y*7}deg) translate3d(${x*3}px,${y*2}px,3px)`},{passive:true});stage.addEventListener('pointerleave',()=>poster.style.transform='');
function closeScene(focus=true){drawing?.dispose();drawing=null;host.hidden=true;host.replaceChildren();poster.hidden=false;actions.hidden=true;inspect.setAttribute('aria-pressed','false');inspect.lastElementChild.textContent='Inspect in 3D';status.textContent='';if(focus)inspect.focus({preventScroll:true})}
async function openScene(automatic=false){
 if(loading)return;
 if(drawing){if(!automatic){userClosed=true;closeScene()}return}
 if(automatic&&(userClosed||calm||!autoModelAllowed(navigator)))return;
 loading=true;inspect.disabled=true;inspect.lastElementChild.textContent='Loading 3D…';status.textContent='';
 try{
   const {mountWorkstation}=await import('./workstation.js');
   if(automatic&&(calm||!story?.enabled))return;
   host.hidden=false;drawing=await mountWorkstation(host,{reducedMotion:calm});
   if(automatic&&(calm||!story?.enabled)){closeScene(false);return}
   drawing.setScrollPose?.(calm?0:story?.progress||0);poster.hidden=true;
   inspect.setAttribute('aria-pressed','true');inspect.lastElementChild.textContent='Show illustration';actions.hidden=false;
   if(!automatic)host.focus({preventScroll:true});
 }catch{closeScene(false);status.textContent='Illustration view · live 3D is unavailable on this device.'}
 finally{loading=false;inspect.disabled=false;if(!drawing)inspect.lastElementChild.textContent='Inspect in 3D';}
}
inspect.addEventListener('click',()=>openScene(false));poster.addEventListener('click',()=>openScene(false));$('#model-reset').addEventListener('click',()=>drawing?.reset());document.querySelectorAll('[data-rotate]').forEach(btn=>btn.addEventListener('click',()=>drawing?.rotate(Number(btn.dataset.rotate))));
host.addEventListener('keydown',e=>{if(!drawing)return;if(['ArrowLeft','ArrowRight','Home','Escape'].includes(e.key)){e.preventDefault();if(e.key==='Escape'){userClosed=true;closeScene()}else if(e.key==='Home')drawing.reset();else drawing.rotate(e.key==='ArrowLeft'?-.25:.25)}});
document.addEventListener('click',ev=>{const link=ev.target.closest('a[href^="#"]');if(!link||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;const target=document.getElementById(link.hash.slice(1));if(!target)return;ev.preventDefault();const top=target.id==='top'?0:target.getBoundingClientRect().top+scrollY-20;const focus=()=>{if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');target.focus({preventScroll:true})};if(lenis)lenis.scrollTo(top,{duration:1.1,onComplete:focus});else{window.scrollTo(0,top);focus()}if(location.hash!==link.hash)history.pushState(null,'',link.hash)});
story=createCoverStory({isCalm:()=>calm,requestModel:()=>{if(!drawing)void openScene(true)},pose:p=>drawing?.setScrollPose?.(p)});
flow=createDocumentFlow({story,reduced:()=>calm});
applyMotion();
new ResizeObserver(onLayout).observe(document.body);
document.fonts.ready.then(onLayout);
