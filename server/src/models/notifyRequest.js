const { supabase, isUuid, throwIfError } = require('../db/supabase');
const { formatMovie } = require('./movie');

const formatNotifyRequest = row => {
  if (!row) return null;
  return {
    _id: row.id,
    movieId: row.movie ? formatMovie(row.movie) : row.movie_id,
    email: row.email,
    userId: row.user_id || undefined,
    notified: Boolean(row.notified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const NotifyRequest = {
  async upsert({ movieId, email, userId }) {
    const normalizedEmail = String(email).trim().toLowerCase();

    // Check existing entry first (matches $setOnInsert behavior).
    const { data: existing, error: findErr } = await supabase
      .from('notify_requests')
      .select('*')
      .eq('movie_id', movieId)
      .eq('email', normalizedEmail)
      .maybeSingle();
    throwIfError(findErr);
    if (existing) return formatNotifyRequest(existing);

    const { data: inserted, error: insErr } = await supabase
      .from('notify_requests')
      .insert({
        movie_id: movieId,
        email: normalizedEmail,
        user_id: userId || null,
        notified: false,
      })
      .select()
      .single();
    throwIfError(insErr);
    return formatNotifyRequest(inserted);
  },

  async findMine(userId, email) {
    const filters = [];
    if (userId && isUuid(userId)) filters.push(`user_id.eq.${userId}`);
    if (email) filters.push(`email.eq.${String(email).trim().toLowerCase()}`);
    if (filters.length === 0) return [];

    const { data, error } = await supabase
      .from('notify_requests')
      .select('*, movie:movies(*)')
      .or(filters.join(','))
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatNotifyRequest);
  },

  async findAllPopulated() {
    const { data, error } = await supabase
      .from('notify_requests')
      .select('*, movie:movies(*)')
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatNotifyRequest);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('notify_requests')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatNotifyRequest(data);
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { error } = await supabase.from('notify_requests').delete().eq('id', id);
    throwIfError(error);
    return true;
  },
};

module.exports = NotifyRequest;
