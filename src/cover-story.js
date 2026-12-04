const clamp = n => Math.min(1,Math.max(0,n));
const smooth = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

// This stage has no event listeners, RAF or scroll container. The document
// clock supplies its bounds; the remaining chapters continue on that same axis.
export function createCoverStory({isCalm,requestModel,pose}) {
  const root=document.querySelector('.cover');
  const groups=[root.querySelector('.cover-copy'),...root.querySelectorAll('.chapter-copy')];
  const marks=[...root.querySelectorAll('.score-step')], label=root.querySelector('.score-label');
  let active=-1,pending=false,prev=-1,enabled=false;
  function enable(){
    enabled=!isCalm() && innerHeight>575;
    root.classList.toggle('story-static',!enabled);root.classList.toggle('story-enabled',enabled);
    root.classList.toggle('story-mobile',enabled && innerWidth<=680);
    active=-1;prev=-1;
  }
  function update({top,height,pinned,viewport}){
    const p=enabled?clamp(-top/Math.max(1,height-pinned)):0;
    if(Math.abs(p-prev)<.0001)return;
    if(p===0)pending=false;
    prev=p;
    const a=smooth(.10,.36,p),b=smooth(.50,.77,p),idx=p<.23?0:p<.635?1:2;
    const values={'--story-p':p,'--assem-o':1-a,'--middle-o':a*(1-b),'--end-o':b,'--copy-out':`${-55*a}px`,'--mid-y':`${(1-a)*38-b*38}px`,'--end-y':`${(1-b)*38}px`,'--plate-y':`${-46*p}px`,'--plate-x':`${-11*p}px`,'--plate-angle':`${-8*p}deg`,'--plate-scale':1+.1*Math.sin(Math.PI*p),'--grid-offset':`${80*p}px`,'--line-progress':p};
    for(const [name,value] of Object.entries(values))root.style.setProperty(name,String(value));
    if(active!==idx){
      active=idx;marks.forEach((el,i)=>el.classList.toggle('is-current',i===idx));
      groups.forEach((el,i)=>{el.inert=enabled&&i!==idx;el.setAttribute('aria-hidden',String(enabled&&i!==idx))});
      label.textContent=['Assembly','Assistive vision','Medical education'][idx];
    }
    if(enabled&&p>.035&&p<.995&&!pending&&top+height>0&&top<viewport){pending=true;requestModel()}
    pose(p);
  }
  return {enable,update,get progress(){return Math.max(0,prev)},get enabled(){return enabled}};
}
