import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

const supabaseUrl = env.SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env');
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

/**
 * Map Postgres / PostgREST error codes to HTTP status codes used by the API.
 */
function mapDbErrorStatus(code?: string): number {
  switch (code) {
    case '23505': // unique_violation
      return 409;
    case '23503': // foreign_key_violation
      return 400;
    case '23502': // not_null_violation
      return 400;
    case '22P02': // invalid_text_representation
      return 400;
    case 'PGRST116': // .single() found no rows
      return 404;
    case 'PGRST205': // table not found in schema cache
    case '42P01': // undefined_table
      return 500;
    case '42501': // insufficient_privilege
      return 403;
    default:
      return 500;
  }
}

/**
 * Throw the API's standard `{ statusCode, message }` error object when a
 * Supabase query returned an error.
 */
export function raiseIfError(
  error: { code?: string; message?: string; details?: string } | null,
  fallbackMessage = 'Database error'
): void {
  if (!error) return;

  const statusCode = mapDbErrorStatus(error.code);
  const message =
    error.code === '42501'
      ? `Supabase permission denied: ${error.message}. Check the GRANT / RLS policies for the table (see src/data/schema.sql).`
      : error.code === 'PGRST205'
        ? `Supabase table not found: ${error.message}. Run src/data/schema.sql in the Supabase SQL editor.`
        : error.message || fallbackMessage;

  throw { statusCode, message };
}
