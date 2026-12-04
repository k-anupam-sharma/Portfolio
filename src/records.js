// The entire archive remains usable when JavaScript is unavailable.
export function initRecords() {
  const work = document.getElementById('work');
  if (!work || work.dataset.recordsInitialized === 'true') return;

  const input = work.querySelector('#records-repo-search');
  const tools = work.querySelector('[data-records-tools]');
  const count = work.querySelector('[data-records-count]');
  const reset = work.querySelector('[data-records-reset]');
  const empty = work.querySelector('[data-records-empty]');
  const rows = Array.from(work.querySelectorAll('[data-records-repo]'));
  if (!input || !tools || !count || !reset || !empty || !rows.length) return;

  work.dataset.recordsInitialized = 'true';
  const normalize = (text) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const searchable = rows.map((row) => normalize(row.textContent));
  let announcementTimer;

  const filter = (immediate = false) => {
    const terms = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    let visible = 0;
    rows.forEach((row, index) => {
      const matches = terms.every((term) => searchable[index].includes(term));
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    empty.hidden = visible !== 0;
    work.dispatchEvent(new CustomEvent('portfolio:layout', {bubbles:true}));
    reset.hidden = input.value.length === 0;
    clearTimeout(announcementTimer);
    const announce = () => {
      count.textContent = `${visible} of ${rows.length} ${visible === 1 ? 'repository' : 'repositories'}`;
    };
    if (immediate) announce();
    else announcementTimer = setTimeout(announce, 180);
  };

  input.addEventListener('input', () => filter());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      input.value = '';
      filter(true);
    }
  });
  reset.addEventListener('click', () => {
    input.value = '';
    filter(true);
    input.focus();
  });
  tools.hidden = false;
  filter(true);
}
