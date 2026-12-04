/* Call after section markup is installed, BEFORE the shared [data-flow] scan.
 * This module installs art only. It owns no scrolling, RAF, or motion state.
 * Load field-scenes.css last, after the base/work/award styles.
 */
const svg = (viewBox, content, className = '') => `<svg class="${className}" ${viewBox ? `viewBox="${viewBox}"` : ''} xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true" focusable="false">${content}</svg>`;

function ornament(className, markup) {
  const el = document.createElement('div');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('inert', '');
  el.innerHTML = markup;
  return el;
}

function flow(el, name) {
  if (el && !el.hasAttribute('data-flow')) el.setAttribute('data-flow', name);
}

export function installFieldArt() {
  if (!document.body) return null;
  if (document.body.classList.contains('field-art-ready')) return document.querySelector('.field-backdrop');

  const backdrop = ornament('field-backdrop', `
    <div class="field-plane field-plane--far"></div>
    <div class="field-plane field-plane--near">
      ${svg(null, `<defs><pattern id="kas-field-registration" width="64" height="152" patternUnits="userSpaceOnUse"><path d="M16 0v19m-6-10h12M16 65v22m-5-11h10M16 142v10M32 24h14v14M32 40h8M16 108h16l9-9h15"/><circle cx="56" cy="99" r="3"/><path d="M12 126h8m-4-4v8"/></pattern></defs><rect width="64" height="100%" fill="url(#kas-field-registration)" stroke="none"/>`, 'field-edge field-edge--left')}
      ${svg(null, `<defs><pattern id="kas-field-registration-r" width="64" height="152" patternUnits="userSpaceOnUse"><path d="M48 0v19m-6-10h12M48 76v18m-4-9h8M48 142v10M16 26h18v18M16 44h8M8 112h13l12-12h15"/><circle cx="8" cy="112" r="3"/></pattern></defs><rect width="64" height="100%" fill="url(#kas-field-registration-r)" stroke="none"/>`, 'field-edge field-edge--right')}
    </div>`);
  // No viewBox: the repeated registration marks retain actual 152px units.
  backdrop.querySelectorAll('.field-edge').forEach(el => el.removeAttribute('viewBox'));
  document.body.prepend(backdrop);

  // Declarative section attributes supplied by the page are preserved.
  document.querySelectorAll('main > section').forEach((el, i) => flow(el, el.id || `section-${i + 1}`));
  flow(document.querySelector('.masthead'), 'masthead');
  flow(document.querySelector('footer'), 'footer');

  const portrait = document.querySelector('.about .id-figure');
  if (portrait) {
    flow(portrait, 'portrait');
    portrait.prepend(ornament('field-registration', `
      <div class="field-registration__paper">
        <div class="field-registration__caption"><span>SUBJECT / 001</span><span>FIELD NOTES</span></div>
        ${svg('0 0 320 360', `<path class="field-paper-rule" d="M24 40h272M24 310h272M40 24v312M280 24v312"/><path d="M18 24h12m-6-6v12M290 24h12m-6-6v12M18 336h12m-6-6v12M290 336h12m-6-6v12"/><circle cx="160" cy="176" r="99" class="field-paper-rule"/><path class="field-paper-rule" d="M50 176h220M160 65v222"/><path d="M244 264h35v25h-35zM249 277h8m4 0h13M263 259v-8m-12 8v-8M263 289v8m-12-8v8"/>`)}
        <div class="field-registration__foot"><span>12.97° N / 77.59° E</span><span>+ KAS</span></div>
      </div>`));
  }

  const aboutCopy = document.querySelector('.about-copy');
  flow(aboutCopy, 'profile-copy');
  aboutCopy?.querySelector('.section-title')?.classList.add('field-profile-title');

  const toolHead = document.querySelector('.tool-head');
  if (toolHead) {
    flow(toolHead, 'kit-heading');
    toolHead.append(ornament('field-circuit', `
      <div class="field-circuit__visual">
        ${svg('0 0 340 116', `<g class="field-circuit__wire"><path d="M15 54h44l16-16h36m50 0h28l18 16h52M59 54v28h52m50 0h31l18-28M259 54h49"/><path d="M136 17V6h85v24" stroke-dasharray="3 5"/></g><g class="field-circuit__hardware"><rect x="111" y="23" width="50" height="73" rx="3"/><rect x="121" y="35" width="30" height="34" rx="1"/><path d="M119 77h34m-34 6h23M105 32h6m-6 12h6m-6 12h6m-6 12h6m50-36h6m-6 12h6m-6 12h6m-6 12h6"/><circle cx="15" cy="54" r="6"/><rect x="259" y="39" width="49" height="30" rx="3"/><path d="m272 48 7 6-7 6m12 0h12"/></g><path class="field-circuit__signal" pathLength="1" d="M21 54h38l16-16h36m50 0h28l18 16h52"/><circle class="field-circuit__node" cx="210" cy="54" r="3"/><g class="field-circuit__labels" fill="currentColor" stroke="none"><text x="7" y="106">INPUT</text><text x="116" y="112">PROCESS</text><text x="257" y="91">ACTION</text><text x="238" y="15">SYS / 01</text></g>`)}
        <span class="field-circuit__legend"><i></i> FROM SIGNAL TO SOMETHING USEFUL</span>
      </div>`));
  }
  document.querySelectorAll('.tool-entry').forEach((el, i) => {
    flow(el, `practice-${i + 1}`);
    el.querySelector('div')?.classList.add('field-practice-copy');
  });

  const contact = document.querySelector('.contact');
  if (contact) {
    contact.prepend(ornament('field-dispatch', `
      <div class="field-dispatch__visual">
        ${svg('0 0 760 360', `<path class="field-dispatch__trail" d="M-18 296C101 377 271 310 242 236c-24-61-116-12-49 24 86 46 175-28 246-89" stroke-dasharray="5 11"/><g class="field-dispatch__fold"><path d="m427 101 284-63-116 208-54-97-114-48Z"/><path d="m427 101 155 22 129-85-170 111 41-26 13 123"/><path d="m541 149-31 62 58-29"/></g><path class="field-dispatch__measure" d="M656 273h64m-6-6 6 6-6 6M693 11v12m-6-6h12"/><text x="591" y="307" class="field-dispatch__label" fill="currentColor" stroke="none">DISPATCH / OPEN CHANNEL</text>`)}
      </div>`));
    flow(contact.querySelector('.contact-grid > div:first-child'), 'contact-title');
    flow(contact.querySelector('.contact-links'), 'contact-links');
  }

  document.body.classList.add('field-art-ready');
  return backdrop;
}
