export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function loading(text = 'Loading…') {
  return `<p class="muted loading">${esc(text)}</p>`;
}

// Logs full error detail to the console and returns a readable message block.
export function errorBlock(context, err) {
  console.error(`[Insight Bank] ${context}`, err);
  const msg = err?.message || err?.details || err?.hint || 'Unknown error (see browser console).';
  return `<div class="alert alert-error"><strong>${esc(context)}.</strong> ${esc(msg)}</div>`;
}

export function fmtNumber(n, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return Number(n).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function todayLocal() {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Only allow http(s) links so a stored value can't run script when clicked.
export function safeUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url, location.href);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function pageHeader(title, subtitle, links = []) {
  const linkHtml = links.length
    ? `<div class="page-links">${links
        .map((l) => `<a class="btn btn-ghost" href="${l.hash}">${esc(l.label)}</a>`)
        .join('')}</div>`
    : '';
  return `<header class="page-header">
    <div>
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ''}
    </div>
    ${linkHtml}
  </header>`;
}

// One-time message shown on the next screen (e.g. "Saved changes" after an edit).
let flash = null;
export function setFlash(message) {
  flash = message;
}
export function takeFlash() {
  const m = flash;
  flash = null;
  return m;
}
