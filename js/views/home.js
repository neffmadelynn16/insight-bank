import { supabase } from '../supabaseClient.js';
import { STRATEGIST } from '../auth.js';
import { esc, fmtNumber, errorBlock } from '../ui.js';

const DESCRIPTIONS = {
  '#insights': 'Browse every insight by audience, with its evidence and how often it has been used.',
  '#add-insight': 'Write a new insight and link the findings that support or contradict it.',
  '#dashboard': 'See which insights get used and how posted ad mockups perform.',
  '#portfolio': 'Case studies and the work samples behind them.',
};

// Counts come from the row count of each table; only the id column is requested.
async function countRows(table, idColumn) {
  const { count, error } = await supabase
    .from(table)
    .select(idColumn, { count: 'exact' })
    .range(0, 0);
  if (error) throw error;
  return count ?? 0;
}

export async function renderHome(view, { role, routes, isStale }) {
  const others = routes.filter((r) => r.hash !== '#home');
  const linkCards = others
    .map(
      (r) => `<a class="link-card" href="${r.hash}">
        <span class="link-card-title">${esc(r.label)} →</span>
        <span class="muted">${esc(DESCRIPTIONS[r.hash] ?? '')}</span>
      </a>`
    )
    .join('');

  if (role !== STRATEGIST) {
    view.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Welcome</p>
        <h1>An advertising strategy portfolio</h1>
        <p class="lead">This portfolio collects case studies from strategy projects. Each one covers the role
        I played and the results, along with the ad mockups, briefs and decks that came out of the work.</p>
        <a class="btn btn-primary" href="#portfolio">View the portfolio →</a>
      </section>`;
    return;
  }

  view.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Welcome back</p>
      <h1>Your Insight Bank</h1>
      <p class="lead">Research findings, the insights built from them, the projects that used them, and the case studies for your portfolio.</p>
    </section>
    <div id="home-stats" class="tile-grid">
      ${['Insights', 'Findings', 'Projects', 'Case studies']
        .map((l) => `<div class="tile"><span class="tile-label">${l}</span><span class="tile-value muted">…</span></div>`)
        .join('')}
    </div>
    <h2 class="section-title">Go to</h2>
    <div class="link-grid">${linkCards}</div>`;

  try {
    const [insights, findings, projects, caseStudies] = await Promise.all([
      countRows('insight', 'insight_id'),
      countRows('finding', 'finding_id'),
      countRows('project', 'project_id'),
      countRows('case_study', 'case_study_id'),
    ]);
    if (isStale()) return;
    const stats = [
      ['Insights', insights, '#insights'],
      ['Findings', findings, null],
      ['Projects', projects, null],
      ['Case studies', caseStudies, '#portfolio'],
    ];
    view.querySelector('#home-stats').innerHTML = stats
      .map(([label, value, href]) => {
        const inner = `<span class="tile-label">${label}</span><span class="tile-value">${fmtNumber(value)}</span>`;
        return href ? `<a class="tile tile-link" href="${href}">${inner}</a>` : `<div class="tile">${inner}</div>`;
      })
      .join('');
  } catch (err) {
    if (isStale()) return;
    view.querySelector('#home-stats').outerHTML = errorBlock('Could not load the counts', err);
  }
}
