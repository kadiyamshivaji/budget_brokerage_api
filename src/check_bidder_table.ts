import { supabase } from './config/db';

/**
 * Check (via Supabase) which tables are reachable and print their columns.
 */
async function checkBidderTable() {
  try {
    const tables = ['users', 'bidder_users', 'requests', 'bids', 'notifications'];

    for (const table of tables) {
      const { data, error } = await supabase.from(table).select('*').limit(1);
      if (error) {
        console.log(`${table}: ERROR ${error.code || ''} ${error.message}`);
      } else {
        const cols = data && data.length > 0 ? Object.keys(data[0]).join(', ') : '(empty table)';
        console.log(`${table}: OK — columns: ${cols}`);
      }
    }
  } catch (err) {
    console.error('Error checking Supabase tables:', err);
  }
}

checkBidderTable();
