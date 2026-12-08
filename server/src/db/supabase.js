const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn(
    'Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set. Database requests will fail until configured in .env.'
  );
}

const supabase = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY || 'placeholder-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = value => typeof value === 'string' && UUID_RE.test(value);

// Normalize PostgREST / PostgreSQL errors into standard JS Error instances.
// Keeps `err.code` (e.g. '23505' for unique violation) so callers can detect conflicts.
const throwIfError = error => {
  if (!error) return;
  const err = new Error(error.message || 'Database error');
  err.code = error.code;
  err.details = error.details;
  err.hint = error.hint;
  throw err;
};

module.exports = {
  supabase,
  isUuid,
  throwIfError,
};
