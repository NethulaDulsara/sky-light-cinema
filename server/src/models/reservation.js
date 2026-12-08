const crypto = require('crypto');
const { supabase, isUuid, throwIfError } = require('../db/supabase');

const formatReservation = row => {
  if (!row) return null;

  const movieVal = row.movie
    ? { _id: row.movie.id, title: row.movie.title }
    : row.movie_id;
  const cinemaVal = row.cinema
    ? { _id: row.cinema.id, name: row.cinema.name }
    : row.cinema_id;
  const cashierVal = row.cashier
    ? { _id: row.cashier.id, name: row.cashier.name, username: row.cashier.username }
    : row.cashier_id || undefined;

  return {
    _id: row.id,
    date: row.date,
    startAt: row.start_at,
    seats: Array.isArray(row.seats) ? row.seats : [],
    ticketPrice: Number(row.ticket_price),
    total: Number(row.total),
    subtotal: row.subtotal != null ? Number(row.subtotal) : undefined,
    convenienceFee: row.convenience_fee != null ? Number(row.convenience_fee) : undefined,
    vat: row.vat != null ? Number(row.vat) : undefined,
    format: row.format || '2D',
    movieId: movieVal,
    cinemaId: cinemaVal,
    showtimeId: row.showtime_id || undefined,
    userId: row.user_id || undefined,
    username: row.username,
    email: row.email || undefined,
    phone: row.phone,
    checkin: Boolean(row.checkin),
    paymentStatus: row.payment_status,
    paymentId: row.payment_id || undefined,
    holdExpiresAt: row.hold_expires_at || undefined,
    channel: row.channel || 'online',
    paymentMethod: row.payment_method || 'online',
    cashierId: cashierVal,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const toDbPayload = (data, { isCreate = false } = {}) => {
  const payload = {};

  if (data._id !== undefined || data.id !== undefined) {
    payload.id = data._id || data.id;
  }

  if (data.date !== undefined) payload.date = new Date(data.date).toISOString();
  else if (isCreate) throw new Error('date is required');

  if (data.startAt !== undefined) payload.start_at = String(data.startAt).trim();
  else if (isCreate) throw new Error('startAt is required');

  if (data.seats !== undefined) payload.seats = data.seats;
  else if (isCreate) throw new Error('seats is required');

  if (data.ticketPrice !== undefined) payload.ticket_price = Number(data.ticketPrice);
  else if (isCreate) throw new Error('ticketPrice is required');

  if (data.total !== undefined) payload.total = Number(data.total);
  else if (isCreate) throw new Error('total is required');

  if (data.subtotal !== undefined) payload.subtotal = data.subtotal != null ? Number(data.subtotal) : null;
  if (data.convenienceFee !== undefined) payload.convenience_fee = data.convenienceFee != null ? Number(data.convenienceFee) : null;
  if (data.vat !== undefined) payload.vat = data.vat != null ? Number(data.vat) : null;
  if (data.format !== undefined) payload.format = data.format || '2D';

  if (data.movieId !== undefined) payload.movie_id = data.movieId;
  else if (isCreate) throw new Error('movieId is required');

  if (data.cinemaId !== undefined) payload.cinema_id = data.cinemaId;
  else if (isCreate) throw new Error('cinemaId is required');

  if (data.showtimeId !== undefined) payload.showtime_id = data.showtimeId || null;
  if (data.userId !== undefined) payload.user_id = data.userId || null;

  if (data.username !== undefined) payload.username = String(data.username);
  else if (isCreate) throw new Error('username is required');

  if (data.email !== undefined) payload.email = data.email || null;

  if (data.phone !== undefined) payload.phone = String(data.phone);
  else if (isCreate) throw new Error('phone is required');

  if (data.checkin !== undefined) payload.checkin = Boolean(data.checkin);
  if (data.paymentStatus !== undefined) payload.payment_status = data.paymentStatus;
  if (data.paymentId !== undefined) payload.payment_id = data.paymentId || null;

  if ('holdExpiresAt' in data) {
    payload.hold_expires_at = data.holdExpiresAt
      ? new Date(data.holdExpiresAt).toISOString()
      : null;
  }

  if (data.channel !== undefined) payload.channel = data.channel;
  if (data.paymentMethod !== undefined) payload.payment_method = data.paymentMethod;
  if (data.cashierId !== undefined) payload.cashier_id = data.cashierId || null;

  return payload;
};

const POPULATE_SELECT =
  '*, movie:movies(id, title), cinema:cinemas(id, name), cashier:users!reservations_cashier_id_fkey(id, name, username)';

const Reservation = {
  activeStatuses: ['paid'],

  newId() {
    return crypto.randomUUID();
  },

  async create(data) {
    const payload = toDbPayload(data, { isCreate: true });
    const { data: row, error } = await supabase
      .from('reservations')
      .insert(payload)
      .select()
      .single();
    throwIfError(error);
    return formatReservation(row);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatReservation(data);
  },

  async findAll({ sortDesc = false } = {}) {
    let query = supabase.from('reservations').select('*');
    if (sortDesc) query = query.order('created_at', { ascending: false });
    const { data, error } = await query;
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async findPaid() {
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('payment_status', 'paid');
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async findActiveForShowtime(showtimeId, excludeId) {
    if (!isUuid(showtimeId)) return [];
    const nowIso = new Date().toISOString();
    let query = supabase
      .from('reservations')
      .select('id, seats')
      .eq('showtime_id', showtimeId)
      .or(`payment_status.eq.paid,and(payment_status.eq.pending,hold_expires_at.gt.${nowIso})`);
    if (excludeId && isUuid(excludeId)) {
      query = query.neq('id', excludeId);
    }
    const { data, error } = await query;
    throwIfError(error);
    return (data || []).map(r => ({ _id: r.id, seats: Array.isArray(r.seats) ? r.seats : [] }));
  },

  async findHeldCounterOrders() {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('reservations')
      .select(POPULATE_SELECT)
      .eq('channel', 'counter')
      .eq('payment_status', 'pending')
      .gt('hold_expires_at', nowIso)
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async findPaidCounterOrders(limit = 500) {
    const { data, error } = await supabase
      .from('reservations')
      .select(POPULATE_SELECT)
      .eq('channel', 'counter')
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false })
      .limit(limit);
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async findMine(userId, username) {
    const filters = [];
    if (userId && isUuid(userId)) filters.push(`user_id.eq.${userId}`);
    if (username) filters.push(`username.eq.${username}`);
    if (filters.length === 0) return [];

    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .or(filters.join(','))
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async findByUsername(username) {
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('username', username);
    throwIfError(error);
    return (data || []).map(formatReservation);
  },

  async updateById(id, updates) {
    if (!isUuid(id)) return null;
    const payload = toDbPayload(updates, { isCreate: false });
    const { data, error } = await supabase
      .from('reservations')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatReservation(data);
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('reservations')
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatReservation(data);
  },
};

module.exports = Reservation;
