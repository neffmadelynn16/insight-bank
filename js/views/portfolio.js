import { supabase } from '../supabaseClient.js';
import { esc, loading, errorBlock, pageHeader, safeUrl } from '../ui.js';

const TYPE_LABELS = { ad_mockup: 'Ad mockup', brief_or_deck: 'Brief or deck', other: 'Other' };

function sampleItem(s) {
  const url = safeUrl(s.link);
  const type = TYPE_LABELS[s.sample_type] ?? 'Other';
  return `<li class="sample">
    <div class="sample-body">
      <div class="sample-head">
        <span class="sample-title">${esc(s.work_sample)}</span>
        <span class="pill pill-type pill-${esc(s.sample_type ?? 'other')}">${esc(type)}</span>
      </div>
      ${s.project ? `<p class="small"><span class="label">Project</span> ${esc(s.project)}</p>` : ''}
      ${s.context ? `<p class="small muted">${esc(s.context)}</p>` : ''}
    </div>
    ${
      url
        ? `<a class="btn btn-primary btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>`
        : `<button class="btn btn-ghost btn-sm" type="button" disabled title="No link saved for this sample">Open</button>`
    }
  </li>`;
}

export async function renderPortfolio(view, { routes, isStale }) {
  const links = routes.filter((r) => r.hash !== '#portfolio').map((r) => ({ hash: r.hash, label: r.label }));
  view.innerHTML = `
    ${pageHeader('Portfolio', 'Case studies and the work samples behind them.', links)}
    <div id="portfolio-list">${loading('Loading case studies…')}</div>`;

  const { data, error } = await supabase
    .from('v_portfolio_gallery')
    .select('case_study_id, case_study, my_role, results, work_sample_id, work_sample, sample_type, link, project, context')
    .order('case_study_id')
    .order('work_sample_id');
  if (isStale()) return;
  const list = view.querySelector('#portfolio-list');
  if (error) {
    list.innerHTML = errorBlock('Could not load the portfolio', error);
    return;
  }

  const studies = new Map();
  for (const row of data ?? []) {
    if (!studies.has(row.case_study_id)) {
      studies.set(row.case_study_id, {
        title: row.case_study,
        my_role: row.my_role,
        results: row.results,
        samples: [],
      });
    }
    if (row.work_sample_id !== null && row.work_sample_id !== undefined) {
      studies.get(row.case_study_id).samples.push(row);
    }
  }

  if (!studies.size) {
    list.innerHTML = '<div class="empty">No case studies yet.</div>';
    return;
  }

  list.innerHTML = `<div class="case-grid">${[...studies.values()]
    .map(
      (cs) => `<article class="card case-card">
        <h2 class="case-title">${esc(cs.title)}</h2>
        <dl class="case-meta">
          ${cs.my_role ? `<div><dt>My role</dt><dd>${esc(cs.my_role)}</dd></div>` : ''}
          ${cs.results ? `<div><dt>Results</dt><dd>${esc(cs.results)}</dd></div>` : ''}
        </dl>
        <h3 class="samples-title">Work samples <span class="count">${cs.samples.length}</span></h3>
        ${
          cs.samples.length
            ? `<ul class="sample-list">${cs.samples.map(sampleItem).join('')}</ul>`
            : '<p class="muted small">No work samples linked yet.</p>'
        }
      </article>`
    )
    .join('')}</div>`;
}
