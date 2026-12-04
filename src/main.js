import { normalizeMotionChoice, resolveMotion } from './motion-mode.js';
import { autoModelAllowed } from './display-budget.js';
import { createCoverStory } from './cover-story.js';
import { createDocumentFlow } from './document-flow.js';
import { installFieldArt } from './field-art.js';
import { initRecords } from './records.js';
const $ = (s) => document.querySelector(s);
// The archive and its decorative upgrades are not prerequisites for native scroll.
for (const install of [initRecords, installFieldArt]) {
  try { install(); } catch (error) { console.warn('Portfolio enhancement unavailable:', error); }
}
const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
let choice = 'auto';
try { choice = normalizeMotionChoice(localStorage.getItem('kas-motion')); } catch { /* Private storage is optional. */ }
let motion = resolveMotion(choice, reduceQuery.matches);
const controls = [...document.querySelectorAll('[data-motion-choice]')];
const cursor=$('#cursor-gizmo'), stage=$('.scene-stage'), poster=$('#scene-poster'), host=$('#model-host'), inspect=$('#inspect'), status=$('#model-status'), actions=$('#model-actions');
let drawing=null, loading=false, userClosed=false, gpuUnavailable=false, cursorSeen=false, mx=0,my=0,cx=0,cy=0;
let story, flow, lenis=null, frame=0, driverVersion=0, touchUntil=0;

// One reader of the actual document position for every input. On touch, the
// browser owns inertia and scrolling; an idle page consumes no scroll frames.
function schedule() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(renderFrame);
}
function renderFrame(t) {
  frame = 0;
  lenis?.raf(t);
  flow.render();
  const follow = cursorSeen && fine.matches && motion.mode === 'full';
  if (follow) {
    cx += (mx-cx)*.25; cy += (my-cy)*.25;
    cursor.style.transform=`translate3d(${cx+13}px,${cy+14}px,0)`; cursor.style.display='block';
  }
  if (lenis || (!motion.off && t < touchUntil) || (follow && Math.abs(mx-cx)+Math.abs(my-cy)>.25)) schedule();
}
function onLayout() { lenis?.resize(); flow?.invalidate(); schedule(); }
async function setWheelDriver() {
  const version = ++driverVersion;
  lenis?.destroy(); lenis = null;
  if (!fine.matches || motion.mode !== 'full') return;
  try {
    const {default: Lenis} = await import('lenis');
    if (version !== driverVersion) return;
    lenis = new Lenis({autoRaf:false,autoResize:false,smoothWheel:true,lerp:.12,syncTouch:false,anchors:false});
    schedule();
  } catch { /* Native scrolling is a complete fallback, also on desktop. */ }
}
function applyMotion() {
  motion = resolveMotion(choice, reduceQuery.matches);
  const body = document.body;
  body.dataset.motionMode = motion.mode;
  body.style.setProperty('--motion-strength', String(motion.strength));
  body.classList.toggle('nomotion', motion.off);
  body.classList.add('motion-ready');
  for (const select of controls) {
    select.value = choice;
    select.title = `Portfolio motion: ${motion.mode}${choice === 'auto' ? ' (automatic)' : ''}`;
  }
  if (motion.mode !== 'full' || !fine.matches) { cursorSeen=false; cursor.style.display='none'; poster.style.transform=''; }
  // Gentle/Off should immediately return to the illustrated reading experience.
  if (drawing && motion.mode !== 'full') closeScene(false);
  else drawing?.setReducedMotion(false);
  story.enable(); flow.setMode();
  void setWheelDriver(); onLayout();
}
for (const select of controls) select.addEventListener('change', () => {
  choice = normalizeMotionChoice(select.value);
  try { localStorage.setItem('kas-motion', choice); } catch { /* Works without persistence. */ }
  applyMotion();
});
for (const query of [reduceQuery, fine]) {
  if (query.addEventListener) query.addEventListener('change', applyMotion); else query.addListener(applyMotion);
}
window.addEventListener('scroll', schedule, {passive:true});
// Some mobile engines coalesce scroll events while panning. Sample the native
// position during the gesture and its momentum tail; never cancel a touch.
function followTouch() {
  if (motion.off) return;
  touchUntil = performance.now() + 700;
  schedule();
}
for (const event of ['touchstart','touchmove','touchend','touchcancel']) {
  window.addEventListener(event, followTouch, {passive:true});
}
window.addEventListener('resize', () => { story.invalidate(); onLayout(); }, {passive:true});
window.addEventListener('pageshow', () => { story.invalidate(); onLayout(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(frame); frame=0; } else { story.invalidate(); onLayout(); }
});
document.addEventListener('toggle',onLayout,true);
document.addEventListener('portfolio:layout',onLayout);
window.addEventListener('pointermove', e => {
  if (!fine.matches || motion.mode !== 'full' || e.pointerType === 'touch') return;
  mx=e.clientX; my=e.clientY; if(!cursorSeen) {cx=mx;cy=my;} cursorSeen=true; schedule();
},{passive:true});
document.documentElement.addEventListener('pointerleave',()=>{cursorSeen=false;cursor.style.display='none'});
stage.addEventListener('pointermove',e=>{if(motion.mode!=='full'||drawing||!fine.matches||e.pointerType==='touch')return;const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;poster.style.transform=`rotateY(${x*9}deg) rotateX(${-y*7}deg) translate3d(${x*3}px,${y*2}px,3px)`},{passive:true});stage.addEventListener('pointerleave',()=>poster.style.transform='');
function closeScene(focus=true){drawing?.dispose();drawing=null;host.hidden=true;host.replaceChildren();poster.hidden=false;actions.hidden=true;inspect.setAttribute('aria-pressed','false');inspect.lastElementChild.textContent='Inspect in 3D';status.textContent='';if(focus)inspect.focus({preventScroll:true})}
async function openScene(automatic=false){
 if(loading)return;
 if(drawing){if(!automatic){userClosed=true;closeScene()}return}
 // Uploading the 3D scene mid-gesture can block a whole swipe on mobile GPUs.
 // The illustrated rig scrubs immediately; touch users can load 3D by choice.
 if(automatic&&(!fine.matches||userClosed||gpuUnavailable||motion.mode!=='full'||!autoModelAllowed(navigator)))return;
 loading=true;inspect.disabled=true;inspect.lastElementChild.textContent='Loading 3D…';status.textContent='';
 try{
   const {mountWorkstation}=await import('./workstation.js');
   if(automatic&&(motion.mode!=='full'||!story?.enabled))return;
   host.hidden=false;drawing=await mountWorkstation(host,{
     reducedMotion:motion.mode!=='full',
     onContextLost:()=>{gpuUnavailable=true;closeScene(false);status.textContent='Illustration view · graphics paused. You can retry 3D.';}
   });
   if(automatic&&(motion.mode!=='full'||!story?.enabled)){closeScene(false);return}
   drawing.setScrollPose?.(motion.mode!=='full'?0:story?.progress||0);poster.hidden=true;
   inspect.setAttribute('aria-pressed','true');inspect.lastElementChild.textContent='Show illustration';actions.hidden=false;
   if(!automatic)host.focus({preventScroll:true});
 }catch{gpuUnavailable=true;closeScene(false);status.textContent='Illustration view · live 3D is unavailable on this device.'}
 finally{loading=false;inspect.disabled=false;if(!drawing)inspect.lastElementChild.textContent='Inspect in 3D';}
}
inspect.addEventListener('click',()=>openScene(false));poster.addEventListener('click',()=>openScene(false));$('#model-reset').addEventListener('click',()=>drawing?.reset());document.querySelectorAll('[data-rotate]').forEach(btn=>btn.addEventListener('click',()=>drawing?.rotate(Number(btn.dataset.rotate))));
host.addEventListener('keydown',e=>{if(!drawing)return;if(['ArrowLeft','ArrowRight','Home','Escape'].includes(e.key)){e.preventDefault();if(e.key==='Escape'){userClosed=true;closeScene()}else if(e.key==='Home')drawing.reset();else drawing.rotate(e.key==='ArrowLeft'?-.25:.25)}});
document.addEventListener('click',ev=>{const link=ev.target.closest('a[href^="#"]');if(!link||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;const target=document.getElementById(link.hash.slice(1));if(!target)return;ev.preventDefault();const top=target.id==='top'?0:target.getBoundingClientRect().top+scrollY-20;const focus=()=>{if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');target.focus({preventScroll:true})};if(lenis)lenis.scrollTo(top,{duration:1.1,onComplete:focus});else{window.scrollTo(0,top);focus()}if(location.hash!==link.hash)history.pushState(null,'',link.hash)});
story=createCoverStory({isCalm:()=>motion.off,isGentle:()=>motion.mode==='gentle',requestModel:()=>{if(!drawing)void openScene(true)},pose:p=>drawing?.setScrollPose?.(p)});
flow=createDocumentFlow({story,reduced:()=>motion.off,strength:()=>motion.strength});
applyMotion();
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onLayout).observe(document.body);
document.fonts?.ready.then(onLayout);
