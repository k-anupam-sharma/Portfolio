export function initSplineShelf(){
  let live=null;
  const scenes=[...document.querySelectorAll('.spline-specimen')];
  const close=(restore=false,message='')=>{
    if(!live)return;
    const {card,frame,box,open,closeBtn,pending,poster,status,timeout}=live;live=null;
    clearTimeout(timeout);frame.onload=null;frame.onerror=null;frame.remove();box.hidden=true;pending.hidden=true;poster.hidden=false;
    open.hidden=false;open.setAttribute('aria-expanded','false');closeBtn.hidden=true;card.classList.remove('is-live');status.textContent=message;
    if(restore)open.focus({preventScroll:true});
  };
  for(const card of scenes){
    const open=card.querySelector('.spline-launch'),closeBtn=card.querySelector('.spline-close'),box=card.querySelector('.spline-runtime'),pending=card.querySelector('.spline-loading'),poster=card.querySelector('.spline-poster'),status=card.querySelector('.spline-live-status');
    open.hidden=false;
    open.addEventListener('click',()=>{
      close();const frame=document.createElement('iframe');
      frame.title=`${card.dataset.title} — interactive demo by Spline`;frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('allow','fullscreen');frame.setAttribute('allowfullscreen','');
      frame.onload=()=>{if(live?.frame!==frame)return;clearTimeout(live.timeout);pending.hidden=true;status.textContent='If the scene is blank, try Open in Spline or Close scene.'};
      frame.onerror=()=>{if(live?.frame===frame)close(true,'Player unavailable. Use Open in Spline to try the source.')};
      open.hidden=true;open.setAttribute('aria-expanded','true');closeBtn.hidden=false;poster.hidden=true;box.hidden=false;pending.hidden=false;card.classList.add('is-live');status.textContent='';
      const timeout=setTimeout(()=>{if(live?.frame===frame)close(true,'The player did not load. Use Open in Spline to try the source.')},18000);
      live={card,frame,box,open,closeBtn,pending,poster,status,timeout};frame.src=card.dataset.player;box.append(frame);closeBtn.focus({preventScroll:true});
    });closeBtn.addEventListener('click',()=>close(true));
  }
  const io=new IntersectionObserver(entries=>{for(const e of entries){if(live?.card===e.target&&!e.isIntersecting)close(false)}},{rootMargin:'110px 0px'});scenes.forEach(s=>io.observe(s));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&live){e.preventDefault();close(true)}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close(false)});
  document.addEventListener('portfolio:motion',e=>{if(e.detail?.reduced&&live)close(live.card.contains(document.activeElement))});
}
