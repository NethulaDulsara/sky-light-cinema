const { supabase, isUuid, throwIfError } = require('../db/supabase');

const SeatLock = {
  async findActiveByShowtime(showtimeId, { excludeSessionId } = {}) {
    if (!isUuid(showtimeId)) return [];
    const nowIso = new Date().toISOString();
    let query = supabase
      .from('seat_locks')
      .select('seat, session_id, expires_at')
      .eq('showtime_id', showtimeId)
      .gt('expires_at', nowIso);

    if (excludeSessionId) {
      query = query.neq('session_id', excludeSessionId);
    }

    const { data, error } = await query;
    throwIfError(error);
    return (data || []).map(row => ({
      seat: row.seat,
      sessionId: row.session_id,
      expiresAt: row.expires_at,
    }));
  },

  async clearExpiredForShowtime(showtimeId, seats) {
    if (!isUuid(showtimeId)) return;
    const nowIso = new Date().toISOString();
    let query = supabase
      .from('seat_locks')
      .delete()
      .eq('showtime_id', showtimeId)
      .lte('expires_at', nowIso);
    if (Array.isArray(seats) && seats.length > 0) {
      query = query.in('seat', seats);
    }
    const { error } = await query;
    throwIfError(error);
  },

  async clearExpiredOrSession({ showtimeId, seats, sessionId }) {
    if (!isUuid(showtimeId) || !Array.isArray(seats) || seats.length === 0) return;
    const nowIso = new Date().toISOString();
    const orFilter = sessionId
      ? `expires_at.lte.${nowIso},session_id.eq.${sessionId}`
      : `expires_at.lte.${nowIso}`;

    const { error } = await supabase
      .from('seat_locks')
      .delete()
      .eq('showtime_id', showtimeId)
      .in('seat', seats)
      .or(orFilter);
    throwIfError(error);
  },

  async deleteByShowtimeAndSession({ showtimeId, sessionId }) {
    let query = supabase.from('seat_locks').delete().eq('session_id', sessionId);
    if (showtimeId && isUuid(showtimeId)) {
      query = query.eq('showtime_id', showtimeId);
    }
    const { error } = await query;
    throwIfError(error);
  },

  async deleteBySession(sessionId) {
    const { error } = await supabase
      .from('seat_locks')
      .delete()
      .eq('session_id', sessionId);
    throwIfError(error);
  },

  async insertMany(locks) {
    if (!Array.isArray(locks) || locks.length === 0) return [];
    const rows = locks.map(l => ({
      showtime_id: l.showtimeId,
      seat: l.seat,
      session_id: l.sessionId,
      expires_at: new Date(l.expiresAt).toISOString(),
    }));

    const { data, error } = await supabase.from('seat_locks').insert(rows).select();
    throwIfError(error);
    return data || [];
  },

  async extendExpiryBySession(sessionId, expiresAt) {
    const { error } = await supabase
      .from('seat_locks')
      .update({ expires_at: new Date(expiresAt).toISOString() })
      .eq('session_id', sessionId);
    throwIfError(error);
  },
};

module.exports = SeatLock;
