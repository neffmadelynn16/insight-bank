import { supabase } from './supabaseClient.js';
import { roleFromSession, ROLE_LABELS, STRATEGIST, VIEWER } from './auth.js';
import { esc } from './ui.js';
import { renderHome } from './views/home.js';
import { renderInsights } from './views/insights.js';
import { renderAddInsight, renderEditInsight } from './views/addInsight.js';
import { renderDashboard } from './views/dashboard.js';
import { renderPortfolio } from './views/portfolio.js';

// Which screens each role can see. A Viewer never reaches a screen that queries other tables.
export const ROUTES = [
  { hash: '#home', label: 'Home', roles: [STRATEGIST, VIEWER], render: renderHome },
  { hash: '#insights', label: 'Insight Bank', roles: [STRATEGIST], render: renderInsights },
  { hash: '#add-insight', label: 'Add Insight', roles: [STRATEGIST], render: renderAddInsight },
  { hash: '#dashboard', label: 'Dashboard', roles: [STRATEGIST], render: renderDashboard },
  { hash: '#portfolio', label: 'Portfolio', roles: [STRATEGIST, VIEWER], render: renderPortfolio },
  // Opened from an insight card's Edit button (#edit-insight?id=12); not in the nav.
  { hash: '#edit-insight', label: 'Edit Insight', roles: [STRATEGIST], render: renderEditInsight, hidden: true, parent: '#insights' },
];

export function routesFor(role) {
  return ROUTES.filter((r) => r.roles.includes(role));
}

const el = (id) => document.getElementById(id);
let currentUserId = null;
let currentRole = null;
let renderToken = 0;

function showSignIn() {
  currentUserId = null;
  currentRole = null;
  el('boot').hidden = true;
  el('app').hidden = true;
  el('view').innerHTML = '';
  el('signin').hidden = false;
  el('signin-password').value = '';
  el('signin-email').focus();
}

function showApp(session) {
  currentUserId = session.user.id;
  currentRole = roleFromSession(session);
  el('boot').hidden = true;
  el('signin').hidden = true;
  el('app').hidden = false;
  el('role-badge').textContent = ROLE_LABELS[currentRole] ?? 'No role';
  route();
}

function renderNav(activeHash) {
  el('nav').innerHTML = routesFor(currentRole)
    .filter((r) => !r.hidden)
    .map(
      (r) =>
        `<a href="${r.hash}" class="${r.hash === activeHash ? 'active' : ''}"${
          r.hash === activeHash ? ' aria-current="page"' : ''
        }>${esc(r.label)}</a>`
    )
    .join('');
}

function route() {
  if (!currentUserId) return;
  const view = el('view');

  if (!ROLE_LABELS[currentRole]) {
    el('nav').innerHTML = '';
    view.innerHTML = `<div class="alert alert-error"><strong>No Insight Bank role.</strong>
      This account's access token has no <code>ib_strategist</code> or <code>ib_viewer</code> role claim
      (found: <code>${esc(currentRole ?? 'none')}</code>), so no data can be shown. Sign out and use a different account.</div>`;
    return;
  }

  const allowed = routesFor(currentRole);
  const [path, query = ''] = location.hash.split('?');
  let match = allowed.find((r) => r.hash === path);
  if (!match) {
    match = allowed[0];
    if (location.hash !== match.hash) {
      history.replaceState(null, '', match.hash);
    }
  }

  renderNav(match.parent ?? match.hash);
  document.title = `${match.label} · Insight Bank`;
  const token = ++renderToken;
  view.innerHTML = '';
  window.scrollTo(0, 0);
  // Views receive a "stale" check so a slow query can't paint over a newer screen.
  match.render(view, {
    role: currentRole,
    routes: allowed.filter((r) => !r.hidden),
    params: new URLSearchParams(query),
    isStale: () => token !== renderToken,
  });
}

el('signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = el('signin-email').value.trim();
  const password = el('signin-password').value;
  const errBox = el('signin-error');
  errBox.hidden = true;

  if (!email || !password) {
    errBox.textContent = 'Enter both your email and password.';
    errBox.hidden = false;
    return;
  }

  const btn = el('signin-btn');
  btn.disabled = true;
  btn.textContent = 'Signing in…';
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  btn.textContent = 'Sign in';

  if (error) {
    console.error('[Insight Bank] Sign-in failed', error);
    const bad = /invalid login credentials/i.test(error.message) || error.status === 400;
    errBox.textContent = bad
      ? 'That email or password is incorrect. Please try again.'
      : `Could not sign in: ${error.message || 'unknown error'}`;
    errBox.hidden = false;
  }
  // On success, onAuthStateChange shows the app.
});

el('signout-btn').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) console.error('[Insight Bank] Sign-out error', error);
  history.replaceState(null, '', location.pathname);
  showSignIn();
});

window.addEventListener('hashchange', route);

// Restores a saved session on reload (supabase-js keeps it in localStorage) and
// reacts to sign-in / sign-out. Token refreshes don't re-render the screen.
supabase.auth.onAuthStateChange((event, session) => {
  setTimeout(() => {
    if (!session) {
      showSignIn();
    } else if (session.user.id !== currentUserId || roleFromSession(session) !== currentRole) {
      showApp(session);
    }
  }, 0);
});
