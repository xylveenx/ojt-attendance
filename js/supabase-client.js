import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0/+esm';

const SUPABASE_URL = 'https://dgviyehmgmxzpjdrksbl.supabase.co'; // <-- replace
const SUPABASE_KEY = 'sb_publishable_tqNIAaNcpCUoz5n5QC8UIA_VWOXnjZF';            // <-- publishable key ONLY

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { experimental: { passkey: true } }
});
