// All depths use one physical coordinate: position within the document viewport.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function initScrollDetails(isCalm) {
  const titles=[...document.querySelectorAll('.section-title em')];
  const nodes=[...document.querySelectorAll('.records-project-image,#about,.toolkit,.contact,.spline-specimen')];
  const active=new Set();let raf=0;
  const observer=new IntersectionObserver(entries=>{for(const e of entries)e.isIntersecting?active.add(e.target):active.delete(e.target);schedule()},{rootMargin:'14% 0px'});
  for(const title of titles){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 200 13');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('ink-underline');
    const path=document.createElementNS(ns,'path');path.setAttribute('d','M3 9 Q78 0 145 5 T197 4');path.setAttribute('pathLength','1');svg.append(path);title.append(svg);observer.observe(title);
  }
  for(const n of nodes)observer.observe(n);
  function update(){raf=0;const calm=isCalm(),vh=innerHeight,mobile=innerWidth<681;for(const el of active){
    const r=el.getBoundingClientRect(),p=clamp((vh-r.top)/(vh+r.height),0,1),d=calm?0:(p-.5)*2;
    if(el.tagName==='EM')el.style.setProperty('--ink-draw',calm?'0':String(1-clamp((vh-r.top)/(vh*.65),0,1)));
    else if(el.id==='about'){el.style.setProperty('--portrait-rise',`${d*(mobile?-20:-65)}px`);el.style.setProperty('--portrait-tilt',`${-5+d*4.5}deg`)}
    else if(el.classList.contains('toolkit'))el.style.setProperty('--kit-rise',`${d*(mobile?-5:-32)}px`);
    else if(el.classList.contains('spline-specimen'))el.style.setProperty('--shelf-pan',`${d*2.8}%`);
    else if(el.classList.contains('contact'))el.style.setProperty('--contact-rise',`${d*(mobile?-12:-37)}px`);
    else{el.style.setProperty('--photo-scale',calm?'1':String(1.13+.04*Math.sin(Math.PI*p)));el.style.setProperty('--image-pan',`${d*5}%`)}
  }}
  function schedule(){if(!raf)raf=requestAnimationFrame(update)}
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});document.addEventListener('portfolio:motion',schedule);return update;
}
