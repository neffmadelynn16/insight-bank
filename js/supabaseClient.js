import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

// Publishable (anon) key only. Permissions are enforced by the database per role.
export const supabase = createClient(
  'https://oacsnwcffvxcvyxqpexc.supabase.co',
  'sb_publishable_Tp2Th3EuuNBw2fO7W83p7Q_r3oYkpOW',
  { db: { schema: 'insight_bank' } }
);
