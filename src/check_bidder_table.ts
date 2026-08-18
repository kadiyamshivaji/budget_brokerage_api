import { pool } from './config/db';

async function checkBidderTable() {
  try {
    const tableRes = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_name = 'bidder_users'"
    );
    console.log('Table bidder_users exists:', tableRes.rows.length > 0);

    if (tableRes.rows.length > 0) {
      const colRes = await pool.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'bidder_users'"
      );
      console.log('Columns in bidder_users table:', colRes.rows);
    }
  } catch (err) {
    console.error('Error checking table:', err);
  } finally {
    await pool.end();
  }
}

checkBidderTable();
