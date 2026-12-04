// One timeline, sampled from the actual document position (no wheel listeners,
// pin spacers, snapping or independent scroll container).
const clamp=n=>Math.min(1,Math.max(0,n));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function createCoverStory({isCalm,requestModel,pose}){
  const root=document.querySelector('.cover'),pin=root.querySelector('.cover-pin');
  const small=matchMedia('(max-width: 680px)'),short=matchMedia('(max-height: 575px)');
  const groups=[root.querySelector('.cover-copy'),...root.querySelectorAll('.chapter-copy')];
  const marks=[...root.querySelectorAll('.score-step')],chapterName=root.querySelector('.score-label');
  let active=-1, pending=false, prev=-1, enabled=false;
  function style(name,value){root.style.setProperty(name,String(value))}
  function enable(){
    enabled=!isCalm()&&!short.matches;root.classList.toggle('story-static',!enabled);root.classList.toggle('story-enabled',enabled);
    root.classList.toggle('story-mobile',enabled&&small.matches);prev=-1;active=-1;update();
  }
  function update(){
    const r=root.getBoundingClientRect();let p=0;
    if(enabled){
      const travel=root.offsetHeight-pin.offsetHeight;
      p=clamp(-r.top/Math.max(1,travel));
    }
    if(Math.abs(p-prev)<.0001)return;prev=p;
    const a=smooth(.10,.36,p),b=smooth(.50,.77,p);
    const opacity=[1-a,a*(1-b),b];
    const idx=p<.23?0:p<.635?1:2;
    style('--story-p',p.toFixed(4));style('--assem-o',opacity[0].toFixed(4));style('--middle-o',opacity[1].toFixed(4));style('--end-o',opacity[2].toFixed(4));
    style('--copy-out',`${(-55*a).toFixed(2)}px`);style('--mid-y',`${((1-a)*38-b*38).toFixed(2)}px`);style('--end-y',`${((1-b)*38).toFixed(2)}px`);
    style('--plate-y',`${(-46*p).toFixed(2)}px`);style('--plate-x',`${(-11*p).toFixed(2)}px`);style('--plate-angle',`${(-8*p).toFixed(2)}deg`);style('--plate-scale',(1+.10*Math.sin(Math.PI*p)).toFixed(4));style('--grid-offset',`${(80*p).toFixed(2)}px`);
    style('--line-progress',p.toFixed(4));
    if(active!==idx){active=idx;marks.forEach((m,i)=>m.classList.toggle('is-current',i===idx));groups.forEach((el,i)=>{el.inert=enabled&&i!==idx;el.setAttribute('aria-hidden',String(enabled&&i!==idx));});chapterName.textContent=['Assembly','Signal path','Exploded view'][idx];}
    if(enabled&&p>.035&&p<.995&&!pending&&r.bottom>0&&r.top<innerHeight){pending=true;requestModel();}
    pose(p);
  }
  const listen=()=>{if(window.requestAnimationFrame){cancelAnimationFrame(listen.raf||0);listen.raf=requestAnimationFrame(update)}};
  window.addEventListener('scroll',listen,{passive:true});window.addEventListener('resize',enable,{passive:true});
  small.addEventListener('change',enable);short.addEventListener('change',enable);
  document.fonts.ready.then(enable);
  return {enable,update,get progress(){return Math.max(0,prev)},get enabled(){return enabled}};
}
