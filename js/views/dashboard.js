import { supabase } from '../supabaseClient.js';
import { esc, fmtNumber, loading, errorBlock, pageHeader } from '../ui.js';

const FORMAT_LABELS = { video: 'Video', carousel: 'Carousel', image: 'Image', story: 'Story' };
const fmtLabel = (f) => FORMAT_LABELS[f] ?? f ?? 'Unknown';

function avg(values) {
  const nums = values.filter((v) => v !== null && v !== undefined).map(Number);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

function groupBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}

function barChart(items) {
  // items: [{ label, value, n }]
  const max = Math.max(...items.map((i) => i.value ?? 0), 0) || 1;
  return `<div class="bar-chart" role="img" aria-label="Average engagement rate by format">
    ${items
      .map((i) => {
        const pct = i.value === null ? 0 : (i.value / max) * 100;
        const tip = `${i.label}: ${i.value === null ? 'no data' : fmtNumber(i.value, 2) + '%'} average engagement across ${i.n} post${i.n === 1 ? '' : 's'}`;
        return `<div class="bar-row" tabindex="0" data-tip="${esc(tip)}">
          <span class="bar-label">${esc(i.label)}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${pct.toFixed(2)}%"></span></span>
          <span class="bar-value">${i.value === null ? '—' : fmtNumber(i.value, 2) + '%'}</span>
        </div>`;
      })
      .join('')}
  </div>`;
}

export async function renderDashboard(view, { isStale }) {
  view.innerHTML = `
    ${pageHeader('Dashboard', 'How insights get used, and how posted work performs.', [
      { hash: '#insights', label: 'Insight Bank' },
      { hash: '#portfolio', label: 'Portfolio' },
    ])}
    <div id="dash-insights">${loading('Loading insight usage…')}</div>
    <div id="dash-posts">${loading('Loading post performance…')}</div>`;

  const [ins, posts] = await Promise.all([
    supabase.from('v_insight_report').select('insight_id, insight_statement, audience, times_used, times_considered'),
    supabase.from('v_post_performance').select('work_sample_id, platform, format, views, engagement_rate_pct'),
  ]);
  if (isStale()) return;

  // ---- Insight usage ----
  const insBox = view.querySelector('#dash-insights');
  if (ins.error) {
    insBox.innerHTML = errorBlock('Could not load insight usage', ins.error);
  } else {
    const rows = ins.data ?? [];
    const used = rows.filter((r) => Number(r.times_used ?? 0) > 0);
    const top = [...used]
      .sort((a, b) => Number(b.times_used) - Number(a.times_used) || String(a.insight_statement).localeCompare(String(b.insight_statement)))
      .slice(0, 5);

    insBox.innerHTML = `
      <div class="tile-grid three">
        <div class="tile"><span class="tile-label">Total insights</span><span class="tile-value">${fmtNumber(rows.length)}</span></div>
        <div class="tile"><span class="tile-label">Used at least once</span><span class="tile-value">${fmtNumber(used.length)}</span></div>
        <div class="tile"><span class="tile-label">Never used</span><span class="tile-value">${fmtNumber(rows.length - used.length)}</span></div>
      </div>
      <section class="card panel">
        <h2 class="panel-title">Top 5 most used insights</h2>
        ${
          top.length
            ? `<ol class="top-list">${top
                .map(
                  (r) => `<li>
                    <span class="top-text">${esc(r.insight_statement)}${r.audience ? ` <span class="muted small">· ${esc(r.audience)}</span>` : ''}</span>
                    <span class="top-count">${fmtNumber(r.times_used)} <span class="muted small">of ${fmtNumber(r.times_considered)} projects</span></span>
                  </li>`
                )
                .join('')}</ol>`
            : '<p class="empty">No insight has been used in a project yet.</p>'
        }
      </section>`;
  }

  // ---- Post performance ----
  const postBox = view.querySelector('#dash-posts');
  if (posts.error) {
    postBox.innerHTML = errorBlock('Could not load post performance', posts.error);
    return;
  }
  const prow = posts.data ?? [];
  if (!prow.length) {
    postBox.innerHTML = `<section class="card panel"><h2 class="panel-title">Post performance</h2><p class="empty">No posted ad mockups yet.</p></section>`;
    return;
  }

  const byFormat = [...groupBy(prow, (r) => r.format)].map(([format, rs]) => ({
    label: fmtLabel(format),
    value: avg(rs.map((r) => r.engagement_rate_pct)),
    n: rs.length,
  }));
  byFormat.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

  const byPF = [...groupBy(prow, (r) => `${r.platform}\u0000${r.format}`)]
    .map(([, rs]) => ({
      platform: rs[0].platform,
      format: fmtLabel(rs[0].format),
      posts: rs.length,
      views: avg(rs.map((r) => r.views)),
      rate: avg(rs.map((r) => r.engagement_rate_pct)),
    }))
    .sort((a, b) => String(a.platform).localeCompare(String(b.platform)) || a.format.localeCompare(b.format));

  postBox.innerHTML = `
    <div class="two-col">
      <section class="card panel">
        <h2 class="panel-title">Average engagement rate by format</h2>
        <p class="muted small">Mean engagement_rate_pct across posted ad mockups.</p>
        ${barChart(byFormat)}
      </section>
      <section class="card panel">
        <h2 class="panel-title">By platform and format</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Platform</th><th>Format</th><th class="num">Posts</th><th class="num">Avg views</th><th class="num">Avg engagement</th></tr></thead>
            <tbody>${byPF
              .map(
                (r) => `<tr>
                  <td>${esc(r.platform)}</td><td>${esc(r.format)}</td>
                  <td class="num">${fmtNumber(r.posts)}</td>
                  <td class="num">${fmtNumber(r.views)}</td>
                  <td class="num">${r.rate === null ? '—' : fmtNumber(r.rate, 2) + '%'}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table>
        </div>
      </section>
    </div>
    <div class="chart-tip" role="tooltip" hidden></div>`;

  // Hover / focus tooltip for the bars
  const tip = postBox.querySelector('.chart-tip');
  const show = (row) => {
    tip.textContent = row.dataset.tip;
    tip.hidden = false;
    const r = row.querySelector('.bar-fill').getBoundingClientRect();
    const host = postBox.getBoundingClientRect();
    tip.style.left = `${Math.max(0, r.right - host.left + 8)}px`;
    tip.style.top = `${r.top - host.top - 6}px`;
  };
  postBox.querySelectorAll('.bar-row').forEach((row) => {
    row.addEventListener('mouseenter', () => show(row));
    row.addEventListener('focus', () => show(row));
    row.addEventListener('mouseleave', () => (tip.hidden = true));
    row.addEventListener('blur', () => (tip.hidden = true));
  });
}
