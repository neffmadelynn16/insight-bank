import { supabase } from '../supabaseClient.js';
import { esc, fmtNumber, loading, errorBlock, pageHeader, takeFlash } from '../ui.js';

const COLUMNS =
  'insight_id, insight_statement, tension, audience, date_written, supporting_findings, contradicting_findings, pct_primary_research, times_considered, times_used, used_in_projects';

function projectsText(value) {
  if (value === null || value === undefined) return '';
  return Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value);
}

function card(i) {
  const supporting = Number(i.supporting_findings ?? 0);
  const contradicting = Number(i.contradicting_findings ?? 0);
  const used = Number(i.times_used ?? 0);
  const considered = Number(i.times_considered ?? 0);
  const pct = i.pct_primary_research;
  const projects = projectsText(i.used_in_projects);

  return `<article class="card insight-card">
    <div class="insight-top">
      <p class="insight-statement">${esc(i.insight_statement)}</p>
      <a class="btn btn-ghost btn-sm" href="#edit-insight?id=${encodeURIComponent(i.insight_id)}" aria-label="Edit this insight">Edit</a>
    </div>
    ${i.tension ? `<p class="tension"><span class="label">Tension</span> ${esc(i.tension)}</p>` : ''}
    <ul class="meta-row">
      <li><span class="pill pill-good">${fmtNumber(supporting)} supporting</span> / <span class="pill pill-warn">${fmtNumber(contradicting)} contradicting</span> findings</li>
      <li>${pct === null || pct === undefined ? '— % primary research' : `${fmtNumber(pct, Number(pct) % 1 ? 1 : 0)}% primary research`}</li>
      <li>Used in ${fmtNumber(used)} of ${fmtNumber(considered)} projects</li>
    </ul>
    ${projects ? `<p class="used-in"><span class="label">Used in</span> ${esc(projects)}</p>` : ''}
  </article>`;
}

export async function renderInsights(view, { isStale }) {
  const flash = takeFlash();
  view.innerHTML = `
    ${flash ? `<div class="alert alert-success" role="status">${esc(flash)}</div>` : ''}
    ${pageHeader('Insight Bank', 'Every insight, grouped by audience.', [{ hash: '#add-insight', label: '+ Add insight' }])}
    <div class="toolbar">
      <div class="segmented" role="radiogroup" aria-label="Filter by use">
        <label><input type="radio" name="use-filter" value="all" checked /> <span>All</span></label>
        <label><input type="radio" name="use-filter" value="used" /> <span>Used</span></label>
        <label><input type="radio" name="use-filter" value="never" /> <span>Never used</span></label>
      </div>
      <input id="insight-search" class="search" type="search" placeholder="Search statement or tension…" aria-label="Search insights" />
    </div>
    <p id="insight-count" class="muted small"></p>
    <div id="insight-list">${loading('Loading insights…')}</div>`;

  const { data, error } = await supabase.from('v_insight_report').select(COLUMNS);
  if (isStale()) return;
  const list = view.querySelector('#insight-list');
  if (error) {
    list.innerHTML = errorBlock('Could not load insights', error);
    return;
  }

  const all = data ?? [];
  const search = view.querySelector('#insight-search');

  function draw() {
    const filter = view.querySelector('input[name="use-filter"]:checked').value;
    const q = search.value.trim().toLowerCase();
    const rows = all.filter((i) => {
      const used = Number(i.times_used ?? 0);
      if (filter === 'used' && used === 0) return false;
      if (filter === 'never' && used !== 0) return false;
      if (!q) return true;
      return (
        (i.insight_statement ?? '').toLowerCase().includes(q) ||
        (i.tension ?? '').toLowerCase().includes(q)
      );
    });

    view.querySelector('#insight-count').textContent = `Showing ${rows.length} of ${all.length} insights`;

    if (!rows.length) {
      list.innerHTML = `<div class="empty">${
        all.length ? 'No insights match this filter or search.' : 'No insights yet. <a href="#add-insight">Add the first one</a>.'
      }</div>`;
      return;
    }

    const groups = new Map();
    for (const r of rows) {
      const key = r.audience ?? 'No audience';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    const names = [...groups.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

    list.innerHTML = names
      .map(
        (name) => `<section class="group">
          <h2 class="group-title">${esc(name)} <span class="count">${groups.get(name).length}</span></h2>
          <div class="card-grid">${groups.get(name).map(card).join('')}</div>
        </section>`
      )
      .join('');
  }

  view.querySelectorAll('input[name="use-filter"]').forEach((r) => r.addEventListener('change', draw));
  search.addEventListener('input', draw);
  draw();
}
