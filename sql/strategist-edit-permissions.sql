-- Lets the Strategist edit and delete insights and their linked findings (evidence).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: grants can repeat, and each policy is dropped before it is created.
-- The Viewer role is not touched.

-- 1. Grants: may the role use these tables at all?
grant select, insert, update, delete on insight_bank.insight  to ib_strategist;
grant select, insert, update, delete on insight_bank.evidence to ib_strategist;

-- 2. Row-level security: which rows? (all of them, for the Strategist)
drop policy if exists strategist_update on insight_bank.insight;
create policy strategist_update on insight_bank.insight for update to ib_strategist using (true) with check (true);

drop policy if exists strategist_delete on insight_bank.insight;
create policy strategist_delete on insight_bank.insight for delete to ib_strategist using (true);

drop policy if exists strategist_read on insight_bank.evidence;
create policy strategist_read on insight_bank.evidence for select to ib_strategist using (true);

drop policy if exists strategist_update on insight_bank.evidence;
create policy strategist_update on insight_bank.evidence for update to ib_strategist using (true) with check (true);

drop policy if exists strategist_delete on insight_bank.evidence;
create policy strategist_delete on insight_bank.evidence for delete to ib_strategist using (true);
