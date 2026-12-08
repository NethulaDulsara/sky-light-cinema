const { supabase, isUuid, throwIfError } = require('../db/supabase');

const formatCinema = row => {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    ticketPrice: Number(row.ticket_price),
    city: row.city,
    seats: Array.isArray(row.seats) ? row.seats : [],
    frozenSeats: Array.isArray(row.frozen_seats) ? row.frozen_seats : [],
    seatsAvailable: Number(row.seats_available),
    image: row.image || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const toDbPayload = (data, { isCreate = false } = {}) => {
  const payload = {};

  if (data.name !== undefined) payload.name = String(data.name).trim();
  else if (isCreate) throw new Error('name is required');

  if (data.ticketPrice !== undefined) payload.ticket_price = Number(data.ticketPrice);
  else if (isCreate) throw new Error('ticketPrice is required');

  if (data.city !== undefined) payload.city = String(data.city).trim().toLowerCase();
  else if (isCreate) throw new Error('city is required');

  if (data.seats !== undefined) payload.seats = data.seats;
  else if (isCreate) throw new Error('seats is required');

  if (data.frozenSeats !== undefined) payload.frozen_seats = Array.isArray(data.frozenSeats) ? data.frozenSeats : [];
  if (data.seatsAvailable !== undefined) payload.seats_available = Number(data.seatsAvailable);
  else if (isCreate) throw new Error('seatsAvailable is required');

  if (data.image !== undefined) payload.image = data.image || null;

  return payload;
};

const Cinema = {
  formatCinema,

  async create(data) {
    const payload = toDbPayload(data, { isCreate: true });
    const { data: row, error } = await supabase
      .from('cinemas')
      .insert(payload)
      .select()
      .single();
    throwIfError(error);
    return formatCinema(row);
  },

  async findAll() {
    const { data, error } = await supabase
      .from('cinemas')
      .select('*')
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatCinema);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('cinemas')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatCinema(data);
  },

  async updateById(id, updates) {
    if (!isUuid(id)) return null;
    const payload = toDbPayload(updates, { isCreate: false });
    const { data, error } = await supabase
      .from('cinemas')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatCinema(data);
  },

  async adjustSeatsAvailable(id, delta) {
    const cinema = await this.findById(id);
    if (!cinema || typeof cinema.seatsAvailable !== 'number') return null;
    const nextCount = Math.max(0, cinema.seatsAvailable + delta);
    return this.updateById(id, { seatsAvailable: nextCount });
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('cinemas')
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatCinema(data);
  },
};

module.exports = Cinema;
