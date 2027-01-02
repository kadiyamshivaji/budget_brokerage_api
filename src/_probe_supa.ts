import { createClient } from '@supabase/supabase-js';

const url = 'https://amrqzbevtzilzcloyhle.supabase.co';
const key = 'sb_publishable_psuwXabetM7glYV-A3Gx6g_hJp8Z1D_';

async function main() {
  const sb = createClient(url, key, { auth: { persistSession: false } });

  // create probe user
  const ins = await sb.from('users').insert({
    id: 'probe-bp', username: 'probe_bp', password: 'x', first_name: 'P', last_name: 'U',
    phone_number: '9999999998', status: 'pending', is_requestor: false, is_bidder: true, is_admin: false,
  }).select();
  console.log('insert probe user:', ins.error ? ins.error.message : 'OK');

  // object write
  const o = await sb.from('users').update({ bidder_profile: { category: 'Plumber', bio: 'x' } }).eq('id', 'probe-bp').select('bidder_profile');
  console.log('object write:', o.error ? `${o.error.code} ${o.error.message}` : JSON.stringify(o.data));
  // string write
  const s = await sb.from('users').update({ bidder_profile: JSON.stringify({ category: 'Plumber', bio: 'x' }) }).eq('id', 'probe-bp').select('bidder_profile');
  console.log('string write:', s.error ? `${s.error.code} ${s.error.message}` : JSON.stringify(s.data));

  // cleanup
  const del = await sb.from('users').delete().eq('id', 'probe-bp');
  console.log('cleanup:', del.error ? del.error.message : 'OK');
}

main().catch((e) => console.error(e));
