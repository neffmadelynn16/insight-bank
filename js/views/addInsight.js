import { supabase } from '../supabaseClient.js';
import { esc, loading, errorBlock, pageHeader, todayLocal, setFlash } from '../ui.js';

const SOURCE_LABELS = {
  Reddit: 'Reddit',
  survey: 'Survey',
  interview: 'Interview',
  article: 'Article',
  report: 'Report',
};

// existing: { stance, strength } when this finding is already linked (edit mode)
function findingRow(f, existing) {
  const id = f.finding_id;
  const on = !!existing;
  const stance = existing?.stance ?? 'supports';
  const strength = String(existing?.strength ?? 2);
  const opt = (value, label, current) =>
    `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;
  return `<li class="finding${on ? ' selected' : ''}" data-finding="${id}">
    <label class="finding-main">
      <input type="checkbox" class="finding-check" value="${id}"${on ? ' checked' : ''} />
      <span class="finding-text">${esc(f.statement)}</span>
      <span class="pill">${esc(SOURCE_LABELS[f.source_type] ?? f.source_type)}</span>
    </label>
    <div class="finding-opts"${on ? '' : ' hidden'}>
      <label>Stance
        <select class="finding-stance">
          ${opt('supports', 'Supports', stance)}
          ${opt('contradicts', 'Contradicts', stance)}
        </select>
      </label>
      <label>Strength
        <select class="finding-strength">
          ${opt('1', '1 · weak', strength)}
          ${opt('2', '2 · moderate', strength)}
          ${opt('3', '3 · strong', strength)}
        </select>
      </label>
    </div>
  </li>`;
}

async function loadLookups() {
  const [aud, fnd] = await Promise.all([
    supabase.from('audience').select('audience_id, name').order('name'),
    supabase
      .from('finding')
      .select('finding_id, statement, source_type, research_doc_id, research_doc(research_doc_id, title)')
      .order('finding_id'),
  ]);
  return { aud, fnd };
}

export function renderAddInsight(view, ctx) {
  return renderInsightForm(view, ctx, null);
}

export async function renderEditInsight(view, ctx) {
  const id = Number(ctx.params?.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    view.innerHTML = `${pageHeader('Edit Insight', '', [{ hash: '#insights', label: 'Back to Insight Bank' }])}
      <div class="alert alert-error">No insight was chosen to edit. Open one from the Insight Bank.</div>`;
    return;
  }
  return renderInsightForm(view, ctx, id);
}

async function renderInsightForm(view, ctx, editId) {
  const { isStale } = ctx;
  const editing = editId !== null;
  view.innerHTML = `
    ${pageHeader(
      editing ? 'Edit Insight' : 'Add Insight',
      editing ? 'Update the insight and the findings linked to it.' : 'Write the insight, then link the findings behind it.',
      [{ hash: '#insights', label: 'Back to Insight Bank' }]
    )}
    <div id="add-root">${loading(editing ? 'Loading the insight…' : 'Loading audiences and findings…')}</div>`;

  const [{ aud, fnd }, ins, ev] = await Promise.all([
    loadLookups(),
    editing
      ? supabase
          .from('insight')
          .select('insight_id, insight_statement, tension, date_written, audience_id')
          .eq('insight_id', editId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    editing
      ? supabase.from('evidence').select('finding_id, stance, strength').eq('insight_id', editId)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (isStale()) return;
  const root = view.querySelector('#add-root');
  const loadErrors = [
    [aud.error, 'Could not load audiences'],
    [fnd.error, 'Could not load findings'],
    [ins.error, 'Could not load the insight'],
    [ev.error, 'Could not load its linked findings'],
  ].filter(([e]) => e);
  if (loadErrors.length) {
    root.innerHTML = loadErrors.map(([e, msg]) => errorBlock(msg, e)).join('');
    return;
  }
  if (editing && !ins.data) {
    root.innerHTML = `<div class="alert alert-error">Insight ${editId} was not found. It may have been deleted.</div>`;
    return;
  }

  const current = ins.data;
  const linked = new Map((ev.data ?? []).map((e) => [e.finding_id, e]));
  const audiences = aud.data ?? [];
  const findings = fnd.data ?? [];

  // Group findings under the title of their research doc.
  const docs = new Map();
  for (const f of findings) {
    const title = f.research_doc?.title ?? `Research doc #${f.research_doc_id}`;
    const key = `${title}\u0000${f.research_doc_id}`;
    if (!docs.has(key)) docs.set(key, { title, items: [] });
    docs.get(key).items.push(f);
  }
  const docGroups = [...docs.values()].sort((a, b) => a.title.localeCompare(b.title));
  const audienceId = current?.audience_id ?? '';

  root.innerHTML = `
    <div id="form-alert"></div>
    <form id="insight-form" class="card form-card" novalidate>
      <fieldset>
        <legend>The insight</legend>
        <div class="field">
          <label for="f-statement">Insight statement <span class="req">*</span></label>
          <textarea id="f-statement" rows="3" placeholder="e.g. Gen Z shoppers trust creators who admit a product's flaws more than polished ads.">${esc(current?.insight_statement ?? '')}</textarea>
          <p class="field-error" id="err-statement" hidden></p>
        </div>
        <div class="field">
          <label for="f-tension">Tension</label>
          <textarea id="f-tension" rows="2" placeholder="The conflict or contradiction that makes this insight matter">${esc(current?.tension ?? '')}</textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="f-date">Date written</label>
            <input id="f-date" type="date" value="${esc(current?.date_written ?? todayLocal())}" />
            <p class="field-error" id="err-date" hidden></p>
          </div>
          <div class="field">
            <label for="f-audience">Audience <span class="req">*</span></label>
            <select id="f-audience">
              <option value="">Choose an audience…</option>
              ${audiences
                .map(
                  (a) =>
                    `<option value="${a.audience_id}"${a.audience_id === audienceId ? ' selected' : ''}>${esc(a.name)}</option>`
                )
                .join('')}
            </select>
            <p class="field-error" id="err-audience" hidden></p>
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Evidence <span class="muted small" id="evidence-count"></span></legend>
        <p class="muted small">Check each finding that relates to this insight, then set whether it supports or contradicts it and how strongly.</p>
        ${
          docGroups.length
            ? docGroups
                .map(
                  (g) => `<div class="doc-group">
                    <h3 class="doc-title">${esc(g.title)}</h3>
                    <ul class="finding-list">${g.items.map((f) => findingRow(f, linked.get(f.finding_id))).join('')}</ul>
                  </div>`
                )
                .join('')
            : '<p class="empty">No findings in the database yet.</p>'
        }
      </fieldset>

      <div class="form-actions">
        <a class="btn btn-ghost" href="#insights">Cancel</a>
        <button type="submit" class="btn btn-primary" id="save-btn">${editing ? 'Save changes' : 'Save insight'}</button>
      </div>
    </form>
    ${
      editing
        ? `<section class="card danger-zone">
            <div>
              <h2>Delete this insight</h2>
              <p class="muted small">This permanently removes the insight, its ${linked.size} linked finding${linked.size === 1 ? '' : 's'},
              and any record of projects that considered or used it. The findings themselves are kept. This cannot be undone.</p>
            </div>
            <div class="danger-actions" id="danger-actions">
              <button type="button" class="btn btn-danger-outline" id="delete-btn">Delete insight…</button>
            </div>
          </section>`
        : ''
    }`;

  const form = root.querySelector('#insight-form');
  const countEl = root.querySelector('#evidence-count');
  const updateCount = () => {
    const n = form.querySelectorAll('.finding-check:checked').length;
    countEl.textContent = `${n} finding${n === 1 ? '' : 's'} selected`;
  };
  updateCount();

  form.addEventListener('change', (e) => {
    if (e.target.classList.contains('finding-check')) {
      const li = e.target.closest('.finding');
      li.classList.toggle('selected', e.target.checked);
      li.querySelector('.finding-opts').hidden = !e.target.checked;
      updateCount();
    }
  });

  function setError(id, msg) {
    const p = root.querySelector(`#err-${id}`);
    p.textContent = msg ?? '';
    p.hidden = !msg;
    const input = p.previousElementSibling;
    input?.classList.toggle('invalid', !!msg);
    input?.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  const alertBox = root.querySelector('#form-alert');
  const showError = (context, err) => {
    alertBox.innerHTML = errorBlock(context, err);
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    const statement = root.querySelector('#f-statement').value.trim();
    const tension = root.querySelector('#f-tension').value.trim();
    const date = root.querySelector('#f-date').value;
    const audience = root.querySelector('#f-audience').value;

    const errors = {
      statement: statement ? null : 'Write the insight statement.',
      audience: audience ? null : 'Choose the audience this insight is about.',
      date: date ? null : 'Enter the date written.',
    };
    Object.entries(errors).forEach(([k, v]) => setError(k, v));
    const firstBad = Object.entries(errors).find(([, v]) => v);
    if (firstBad) {
      alertBox.innerHTML = `<div class="alert alert-error">Please fix the highlighted fields.</div>`;
      root.querySelector(`#f-${firstBad[0]}`).focus();
      return;
    }

    const evidence = [...form.querySelectorAll('.finding-check:checked')].map((cb) => {
      const li = cb.closest('.finding');
      return {
        finding_id: Number(cb.value),
        stance: li.querySelector('.finding-stance').value,
        strength: Number(li.querySelector('.finding-strength').value),
      };
    });
    const fields = {
      insight_statement: statement,
      tension: tension || null,
      date_written: date,
      audience_id: Number(audience),
    };

    const btn = root.querySelector('#save-btn');
    const idleLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Saving…';
    const reset = () => {
      btn.disabled = false;
      btn.textContent = idleLabel;
    };

    if (editing) {
      await saveEdit(fields, evidence, reset);
    } else {
      await saveNew(fields, evidence, reset);
    }
  });

  async function saveNew(fields, evidence, reset) {
    const { data: inserted, error: insErr } = await supabase
      .from('insight')
      .insert(fields)
      .select('insight_id')
      .single();
    if (insErr) {
      reset();
      showError('The insight was not saved', insErr);
      return;
    }

    const insightId = inserted.insight_id;
    if (evidence.length) {
      const { error: evErr } = await supabase
        .from('evidence')
        .insert(evidence.map((ev) => ({ insight_id: insightId, ...ev })));
      if (evErr) {
        if (isStale()) return;
        console.error('[Insight Bank] Evidence insert failed', evErr);
        root.innerHTML = `<div class="alert alert-error"><strong>The insight was saved (ID ${insightId}), but its evidence was not.</strong>
          ${esc(evErr.message || 'Unknown error (see browser console).')}
          The insight now appears in the Insight Bank with no linked findings.</div>
          <p><a class="btn btn-primary" href="#insights">Go to the Insight Bank</a></p>`;
        return;
      }
    }

    if (isStale()) return;
    root.innerHTML = `<div class="card success-card">
      <div class="success-icon" aria-hidden="true">✓</div>
      <h2>Insight saved</h2>
      <p>“${esc(fields.insight_statement)}” was added${
        evidence.length ? ` with ${evidence.length} linked finding${evidence.length === 1 ? '' : 's'}` : ' with no linked findings'
      }.</p>
      <div class="form-actions center">
        <a class="btn btn-primary" href="#insights">View it in the Insight Bank</a>
        <button type="button" class="btn btn-ghost" id="add-another">Add another insight</button>
      </div>
    </div>`;
    root.querySelector('#add-another').addEventListener('click', () => renderAddInsight(view, ctx));
  }

  async function saveEdit(fields, evidence, reset) {
    // 1. Update the insight itself. .select() confirms a row was actually changed.
    const { data: updated, error: upErr } = await supabase
      .from('insight')
      .update(fields)
      .eq('insight_id', editId)
      .select('insight_id');
    if (upErr || !updated?.length) {
      reset();
      showError(
        'Your changes were not saved',
        upErr ?? { message: 'The database changed no rows. The insight may have been deleted, or editing is not allowed for this account.' }
      );
      return;
    }

    // 2. Remove links to findings that were unchecked.
    const keep = new Set(evidence.map((e) => e.finding_id));
    const removed = [...linked.keys()].filter((id) => !keep.has(id));
    if (removed.length) {
      const { error } = await supabase
        .from('evidence')
        .delete()
        .eq('insight_id', editId)
        .in('finding_id', removed);
      if (error) {
        reset();
        showError('The insight was updated, but unchecked findings could not be unlinked', error);
        return;
      }
    }

    // 3. Add new links and update stance/strength on existing ones.
    if (evidence.length) {
      const { error } = await supabase
        .from('evidence')
        .upsert(
          evidence.map((ev) => ({ insight_id: editId, ...ev })),
          { onConflict: 'insight_id,finding_id' }
        );
      if (error) {
        reset();
        showError('The insight was updated, but its linked findings could not be saved', error);
        return;
      }
    }

    if (isStale()) return;
    setFlash(`Saved changes to “${fields.insight_statement}”.`);
    location.hash = '#insights';
  }

  // ---- Delete (edit mode only), with an inline confirm step ----
  const dangerActions = root.querySelector('#danger-actions');
  if (!dangerActions) return;
  const idleDanger = dangerActions.innerHTML;

  dangerActions.addEventListener('click', async (e) => {
    const id = e.target.id;
    if (id === 'delete-btn') {
      dangerActions.innerHTML = `<span class="small"><strong>Delete permanently?</strong></span>
        <button type="button" class="btn btn-ghost btn-sm" id="delete-cancel">Cancel</button>
        <button type="button" class="btn btn-danger btn-sm" id="delete-confirm">Yes, delete</button>`;
      dangerActions.querySelector('#delete-cancel').focus();
    } else if (id === 'delete-cancel') {
      dangerActions.innerHTML = idleDanger;
    } else if (id === 'delete-confirm') {
      e.target.disabled = true;
      e.target.textContent = 'Deleting…';
      const { data, error } = await supabase
        .from('insight')
        .delete()
        .eq('insight_id', editId)
        .select('insight_id');
      if (error || !data?.length) {
        dangerActions.innerHTML = idleDanger;
        showError(
          'The insight was not deleted',
          error ?? { message: 'The database deleted no rows. Deleting may not be allowed for this account.' }
        );
        return;
      }
      if (isStale()) return;
      setFlash(`Deleted “${current.insight_statement}”.`);
      location.hash = '#insights';
    }
  });
}
