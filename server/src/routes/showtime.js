const express = require('express');
const auth = require('../middlewares/auth');
const Showtime = require('../models/showtime');
const Reservation = require('../models/reservation');
const SeatLock = require('../models/seatLock');

const router = new express.Router();

// Guest-safe seat availability for a showtime: booked seats (paid, or pending
// with an unexpired hold) and seats currently held by other sessions.
router.get('/showtimes/:id/seats', async (req, res) => {
  const showtimeId = req.params.id;
  try {
    const [reservations, locks] = await Promise.all([
      Reservation.findActiveForShowtime(showtimeId),
      SeatLock.findActiveByShowtime(showtimeId),
    ]);

    const booked = reservations.reduce(
      (acc, r) => acc.concat(Array.isArray(r.seats) ? r.seats : []),
      []
    );
    const held = locks.map(l => ({ seat: l.seat, sessionId: l.sessionId }));

    res.send({ booked, held });
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Create a showtime
router.post('/showtimes', auth.enhance, async (req, res) => {
  try {
    const showtime = await Showtime.create(req.body);
    res.status(201).send(showtime);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get all showtimes
router.get('/showtimes', async (req, res) => {
  try {
    const showtimes = await Showtime.findAll();
    res.send(showtimes);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get showtime by id
router.get('/showtimes/:id', async (req, res) => {
  try {
    const showtime = await Showtime.findById(req.params.id);
    return !showtime ? res.sendStatus(404) : res.send(showtime);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Update showtime by id
router.patch('/showtimes/:id', auth.enhance, async (req, res) => {
  const updates = Object.keys(req.body);
  const allowedUpdates = ['startAt', 'startDate', 'endDate', 'movieId', 'cinemaId', 'format', 'frozenSeats'];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));

  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const showtime = await Showtime.updateById(req.params.id, req.body);
    return !showtime ? res.sendStatus(404) : res.send(showtime);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Delete showtime by id
router.delete('/showtimes/:id', auth.enhance, async (req, res) => {
  try {
    const showtime = await Showtime.deleteById(req.params.id);
    return !showtime ? res.sendStatus(404) : res.send(showtime);
  } catch (e) {
    return res.sendStatus(400);
  }
});

module.exports = router;
