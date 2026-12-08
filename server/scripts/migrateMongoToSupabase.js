/**
 * One-time data migration script: MongoDB -> Supabase (PostgreSQL).
 *
 * Prerequisites:
 *   1. Run server/supabase/schema.sql in your Supabase SQL Editor first.
 *   2. Ensure server/.env has BOTH:
 *        MONGODB_URI="mongodb+srv://..."
 *        SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
 *        SUPABASE_SERVICE_ROLE_KEY="eyJ..."
 *   3. Run: node server/scripts/migrateMongoToSupabase.js
 */
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { MongoClient } = require('mongodb');
const { supabase } = require('../src/db/supabase');

const idMap = new Map();
const mapId = mongoId => {
  if (!mongoId) return null;
  const key = String(mongoId);
  if (!idMap.has(key)) idMap.set(key, crypto.randomUUID());
  return idMap.get(key);
};

async function insertBatches(table, rows, batchSize = 200) {
  if (!rows.length) {
    console.log(`  [${table}] 0 rows (skipped)`);
    return;
  }
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk);
    if (error) {
      throw new Error(`Failed inserting into ${table}: ${error.message}`);
    }
  }
  console.log(`  [${table}] migrated ${rows.length} rows`);
}

async function run() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in server/.env to read existing MongoDB data.');
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in server/.env.');
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db();
  console.log(`Connected to MongoDB database: ${db.databaseName}`);

  // 1. Users
  const users = await db.collection('users').find({}).toArray();
  await insertBatches(
    'users',
    users.map(u => ({
      id: mapId(u._id),
      name: u.name || u.username || 'User',
      username: String(u.username || '').trim().toLowerCase(),
      email: String(u.email || `${u._id}@placeholder.local`).trim().toLowerCase(),
      password: u.password || null,
      role: u.role || 'guest',
      facebook: u.facebook || null,
      google: u.google || null,
      phone: u.phone ? String(u.phone).trim() : null,
      imageurl: u.imageurl || null,
      tokens: Array.isArray(u.tokens) ? u.tokens : [],
      created_at: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
      updated_at: u.updatedAt ? new Date(u.updatedAt).toISOString() : new Date().toISOString(),
    }))
  );

  // 2. Movies
  const movies = await db.collection('movies').find({}).toArray();
  await insertBatches(
    'movies',
    movies.map(m => ({
      id: mapId(m._id),
      title: String(m.title || '').trim().toLowerCase(),
      image: m.image || null,
      language: String(m.language || 'english').trim().toLowerCase(),
      genre: String(m.genre || 'drama').trim().toLowerCase(),
      director: String(m.director || 'unknown').trim().toLowerCase(),
      cast: String(m.cast || 'unknown').trim().toLowerCase(),
      description: String(m.description || '').trim().toLowerCase(),
      duration: Number(m.duration || 120),
      trailer_url: m.trailerUrl || null,
      certification: m.certification || null,
      imdb_rating: m.imdbRating != null ? Number(m.imdbRating) : null,
      country: m.country ? String(m.country).trim().toLowerCase() : null,
      backdrop_image: m.backdropImage || null,
      gallery: Array.isArray(m.gallery) ? m.gallery : [],
      release_date: m.releaseDate ? new Date(m.releaseDate).toISOString() : new Date().toISOString(),
      end_date: m.endDate ? new Date(m.endDate).toISOString() : new Date().toISOString(),
    }))
  );

  // 3. Cinemas
  const cinemas = await db.collection('cinemas').find({}).toArray();
  await insertBatches(
    'cinemas',
    cinemas.map(c => ({
      id: mapId(c._id),
      name: String(c.name || 'Hall').trim(),
      ticket_price: Number(c.ticketPrice || 0),
      city: String(c.city || 'colombo').trim().toLowerCase(),
      seats: Array.isArray(c.seats) ? c.seats : [],
      frozen_seats: Array.isArray(c.frozenSeats) ? c.frozenSeats : [],
      seats_available: Number(c.seatsAvailable || 0),
      image: c.image || null,
    }))
  );

  // 4. Showtimes (skip orphans whose movie/cinema no longer exist)
  const showtimes = await db.collection('showtimes').find({}).toArray();
  const validShowtimes = showtimes.filter(
    s => idMap.has(String(s.movieId)) && idMap.has(String(s.cinemaId))
  );
  await insertBatches(
    'showtimes',
    validShowtimes.map(s => ({
      id: mapId(s._id),
      start_at: String(s.startAt || ''),
      start_date: s.startDate ? new Date(s.startDate).toISOString() : new Date().toISOString(),
      end_date: s.endDate ? new Date(s.endDate).toISOString() : new Date().toISOString(),
      format: s.format || '2D',
      frozen_seats: Array.isArray(s.frozenSeats) ? s.frozenSeats : [],
      movie_id: mapId(s.movieId),
      cinema_id: mapId(s.cinemaId),
    }))
  );

  // 5. Reservations (only those with valid movie & cinema)
  const reservations = await db.collection('reservations').find({}).toArray();
  const validReservations = reservations.filter(
    r => idMap.has(String(r.movieId)) && idMap.has(String(r.cinemaId))
  );
  await insertBatches(
    'reservations',
    validReservations.map(r => ({
      id: mapId(r._id),
      date: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
      start_at: String(r.startAt || ''),
      seats: Array.isArray(r.seats) ? r.seats : [],
      ticket_price: Number(r.ticketPrice || 0),
      total: Number(r.total || 0),
      subtotal: r.subtotal != null ? Number(r.subtotal) : null,
      convenience_fee: r.convenienceFee != null ? Number(r.convenienceFee) : null,
      vat: r.vat != null ? Number(r.vat) : null,
      format: r.format || '2D',
      movie_id: mapId(r.movieId),
      cinema_id: mapId(r.cinemaId),
      showtime_id: r.showtimeId && idMap.has(String(r.showtimeId)) ? mapId(r.showtimeId) : null,
      user_id: r.userId && idMap.has(String(r.userId)) ? mapId(r.userId) : null,
      username: String(r.username || 'Guest'),
      email: r.email || null,
      phone: String(r.phone || '0000000000'),
      checkin: Boolean(r.checkin),
      payment_status: r.paymentStatus || 'paid',
      payment_id: r.paymentId || null,
      hold_expires_at: r.holdExpiresAt ? new Date(r.holdExpiresAt).toISOString() : null,
      channel: r.channel || 'online',
      payment_method: r.paymentMethod || 'online',
      cashier_id: r.cashierId && idMap.has(String(r.cashierId)) ? mapId(r.cashierId) : null,
      created_at: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      updated_at: r.updatedAt ? new Date(r.updatedAt).toISOString() : new Date().toISOString(),
    }))
  );

  // 6. Notify Requests
  const notifies = await db.collection('notifyrequests').find({}).toArray();
  const validNotifies = notifies.filter(n => idMap.has(String(n.movieId)));
  await insertBatches(
    'notify_requests',
    validNotifies.map(n => ({
      id: mapId(n._id),
      movie_id: mapId(n.movieId),
      email: String(n.email || '').trim().toLowerCase(),
      user_id: n.userId && idMap.has(String(n.userId)) ? mapId(n.userId) : null,
      notified: Boolean(n.notified),
      created_at: n.createdAt ? new Date(n.createdAt).toISOString() : new Date().toISOString(),
    }))
  );

  // 7. Settings (singleton)
  const settings = await db.collection('settings').findOne({});
  if (settings) {
    await insertBatches('settings', [
      {
        id: 1,
        formats: Array.isArray(settings.formats) ? settings.formats : [],
        convenience_fee_rate: Number(settings.convenienceFeeRate ?? 0.02),
        vat_rate: Number(settings.vatRate ?? 0.18),
        weekend_surcharge: Number(settings.weekendSurcharge ?? 0.15),
        peak_surcharge: Number(settings.peakSurcharge ?? 0.1),
        peak_start_hour: Number(settings.peakStartHour ?? 18),
        peak_end_hour: Number(settings.peakEndHour ?? 23),
        refund_window_hours: Number(settings.refundWindowHours ?? 3),
        hero_movie_ids: Array.isArray(settings.heroMovieIds)
          ? settings.heroMovieIds.map(id => mapId(id)).filter(Boolean)
          : [],
        offers: Array.isArray(settings.offers) ? settings.offers : [],
      },
    ]);
  }

  await client.close();
  console.log('\nMigration complete!');
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
