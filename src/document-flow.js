import { depthAmplitude } from './display-budget.js';

// Unitless coordinates for CSS layers. Each wrapper stays in document flow;
// only its decorative children are transformed, so their motion never feeds
// back into the geometry used by this clock.
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export function sampleSurface(y, viewport, top, height, limit = Infinity) {
  // First/last scenes cannot travel a full viewport past either document edge.
  const start = Math.max(0, top - viewport);
  const end = Math.min(limit, top + height);
  const local = clamp((y - start) / Math.max(1, end - start));
  const phase = local * 2 - 1;
  return {local, phase, focus: 1 - Math.abs(phase)};
}
const round = n => Number(n.toFixed(4));

export function createDocumentFlow({story, reduced, strength = () => 1}) {
  const body = document.body;
  const style = body.style;
  const progressBar = document.querySelector('.page-progress');
  const track = document.querySelector('.ticker-track');
  const unit = track.querySelector('.ticker-unit');
  // The track is decorative; the parent exposes the complete list to AT.
  const targets = [...document.querySelectorAll('[data-flow]')].map(node => ({node, last: NaN}));
  const cover = document.querySelector('.cover');
  const pin = document.querySelector('.cover-pin');
  const waypoint = document.querySelector('.folio-coordinate');
  const chapters = ['cover','about','toolkit','work','wins','contact'].map(id => document.getElementById(id));
  let metrics = [], viewport = 1, limit = 1, band = 1, amplitude = 1, coverTop = 0, coverHeight = 1, pinHeight = 1;
  let dirty = true, previousY = NaN, lastChapter = -1, lastPercent = -1;
  let chapterTops = [];

  function measure(y) {
    // Re-read dimensions only after actual layout changes, not on every wheel tick.
    viewport = Math.max(1, window.innerHeight);
    limit = Math.max(1, document.documentElement.scrollHeight - viewport);
    band = Math.max(1, unit.offsetWidth);
    // Include one extra tile for the maximum scroll translation, including on
    // ultrawide monitors. No allocations on normal animation frames.
    const count = Math.max(2, Math.ceil(track.parentElement.clientWidth / band) + 1);
    while (track.childElementCount < count) track.append(unit.cloneNode(true));
    while (track.childElementCount > count) track.lastElementChild.remove();
    amplitude = depthAmplitude(window.innerWidth, viewport, matchMedia('(pointer: coarse)').matches);
    const coverRect = cover.getBoundingClientRect();
    coverTop = coverRect.top + y; coverHeight = cover.offsetHeight; pinHeight = pin.offsetHeight;
    chapterTops = chapters.map(node => node.getBoundingClientRect().top + y);
    metrics = [];
    for (const record of targets) {
      const rect = record.node.getBoundingClientRect();
      record.last = NaN;
      if (rect.height > 0 && rect.width > 0) metrics.push({...record, top: rect.top + y, height: rect.height});
    }
    dirty = false;
    previousY = NaN;
  }

  function render() {
    const actualY = window.scrollY;
    if (dirty) measure(actualY);
    const y = clamp(actualY, 0, limit);
    if (previousY === y) return;
    previousY = y;
    const pct = clamp(y / limit), calm = reduced();
    const amount = calm ? 0 : amplitude * strength();
    style.setProperty('--amp',String(amount));
    style.setProperty('--route-progress',String(round(pct)));
    progressBar.style.transform = `scaleX(${pct})`;
    const percent = Math.round(pct * 100);
    if (percent !== lastPercent) {waypoint.querySelector('b').textContent = `${String(percent).padStart(2,'0')}%`; lastPercent = percent;}
    const anchor = y + viewport * .48;
    const current = pct >= .998 ? chapters.length - 1 : Math.max(0,chapterTops.reduce((a,top,i)=>top<=anchor?i:a,0));
    if(current !== lastChapter){waypoint.querySelector('span').textContent=['Cover','Profile','Toolkit','Projects','Wins','Contact'][current];lastChapter=current;}
    // A 152px tile is exactly four graph squares. Negative modulo keeps
    // both repeating planes in a one-tile buffer on arbitrarily long pages.
    style.setProperty('--far-y', `${round(-((y * .21 * amount) % 152))}px`);
    style.setProperty('--near-y', `${round(-((y * .53 * amount) % 152))}px`);
    track.style.transform = `translate3d(${-((y * .34 * amount) % band)}px,0,0)`;
    story.update({top:coverTop-y, height:coverHeight, pinned:pinHeight, viewport});
    if(calm) return;
    for(const record of metrics){
      const {phase,local,focus}=sampleSurface(y,viewport,record.top,record.height,limit);
      const value=round(phase);
      if(record.last===value)continue;
      const css=record.node.style;
      css.setProperty('--depth',String(round(phase * amount)));
      css.setProperty('--phase',String(value));css.setProperty('--local',String(round(local)));css.setProperty('--focus',String(round(focus)));
      record.last=value;
    }
  }

  function invalidate(){dirty=true;}
  function setMode(){
    body.classList.toggle('flow-on',!reduced());
    if(reduced()) for(const {node} of targets){for(const name of ['--phase','--depth','--local','--focus'])node.style.removeProperty(name);}
    invalidate();render();
  }
  return {render,invalidate,setMode};
}
