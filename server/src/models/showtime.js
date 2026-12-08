const { supabase, isUuid, throwIfError } = require('../db/supabase');

const formatShowtime = row => {
  if (!row) return null;
  return {
    _id: row.id,
    startAt: row.start_at,
    startDate: row.start_date,
    endDate: row.end_date,
    format: row.format || '2D',
    frozenSeats: Array.isArray(row.frozen_seats) ? row.frozen_seats : [],
    movieId: row.movie_id,
    cinemaId: row.cinema_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const toDbPayload = (data, { isCreate = false } = {}) => {
  const payload = {};

  if (data.startAt !== undefined) payload.start_at = String(data.startAt).trim();
  else if (isCreate) throw new Error('startAt is required');

  if (data.startDate !== undefined) payload.start_date = new Date(data.startDate).toISOString();
  else if (isCreate) throw new Error('startDate is required');

  if (data.endDate !== undefined) payload.end_date = new Date(data.endDate).toISOString();
  else if (isCreate) throw new Error('endDate is required');

  if (data.format !== undefined) payload.format = data.format ? String(data.format).trim() : '2D';
  if (data.frozenSeats !== undefined) payload.frozen_seats = Array.isArray(data.frozenSeats) ? data.frozenSeats : [];

  if (data.movieId !== undefined) payload.movie_id = data.movieId;
  else if (isCreate) throw new Error('movieId is required');

  if (data.cinemaId !== undefined) payload.cinema_id = data.cinemaId;
  else if (isCreate) throw new Error('cinemaId is required');

  return payload;
};

const Showtime = {
  formatShowtime,

  async create(data) {
    const payload = toDbPayload(data, { isCreate: true });
    const { data: row, error } = await supabase
      .from('showtimes')
      .insert(payload)
      .select()
      .single();
    throwIfError(error);
    return formatShowtime(row);
  },

  async findAll() {
    const { data, error } = await supabase
      .from('showtimes')
      .select('*')
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatShowtime);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('showtimes')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatShowtime(data);
  },

  async updateById(id, updates) {
    if (!isUuid(id)) return null;
    const payload = toDbPayload(updates, { isCreate: false });
    const { data, error } = await supabase
      .from('showtimes')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatShowtime(data);
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('showtimes')
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatShowtime(data);
  },
};

module.exports = Showtime;
