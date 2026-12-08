-- ---------------------------------------------------------------------
-- 6. Row-level security
-- Paste this at the very end of the main script, after the
-- "update auth.users ..." lines.
--
-- Supabase can switch row-level security (RLS) on for new tables. With RLS
-- on and no policy, a role gets zero rows back, with no error. Rebuilding
-- the schema also deletes every policy. So the script switches RLS on itself
-- and recreates the policies every time it runs.
--
-- The three views keep working for both roles: they run as their owner,
-- whose access isn't limited by these policies.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'insight_bank' loop
    execute format('alter table insight_bank.%I enable row level security', t);

    -- Strategist: every row, for reading, adding, editing and deleting.
    execute format('drop policy if exists strategist_all on insight_bank.%I', t);
    execute format(
      'create policy strategist_all on insight_bank.%I for all to ib_strategist using (true) with check (true)', t);
  end loop;

  -- Viewer: read-only, and only on the portfolio tables it was granted above.
  foreach t in array array['case_study', 'case_study_work_sample', 'work_sample', 'ad_mockup', 'brief_or_deck'] loop
    execute format('drop policy if exists viewer_read on insight_bank.%I', t);
    execute format('create policy viewer_read on insight_bank.%I for select to ib_viewer using (true)', t);
  end loop;
end $$;
