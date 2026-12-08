const express = require('express');
const auth = require('../middlewares/auth');
const upload = require('../utils/multer');
const { uploadToSupabase } = require('../utils/storage');
const Cinema = require('../models/cinema');
const userModeling = require('../utils/userModeling');

const router = new express.Router();

// Create a cinema
router.post('/cinemas', auth.enhance, async (req, res) => {
  try {
    const cinema = await Cinema.create(req.body);
    res.status(201).send(cinema);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

router.post(
  '/cinemas/photo/:id',
  auth.enhance,
  upload('cinemas').single('file'),
  async (req, res, next) => {
    const { file } = req;
    const cinemaId = req.params.id;
    try {
      if (!file) {
        const error = new Error('Please upload a file');
        error.httpStatusCode = 400;
        return next(error);
      }
      const existing = await Cinema.findById(cinemaId);
      if (!existing) return res.sendStatus(404);
      const uploaded = await uploadToSupabase('cinemas', file);
      const cinema = await Cinema.updateById(cinemaId, { image: uploaded.url });
      res.send({ cinema, file: { filename: uploaded.path, path: uploaded.url } });
    } catch (e) {
      console.log(e);
      res.status(400).send({ error: e.message || e });
    }
  }
);

// Get all cinemas
router.get('/cinemas', async (req, res) => {
  try {
    const cinemas = await Cinema.findAll();
    res.send(cinemas);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Cinema User modeling (GET ALL CINEMAS)
router.get('/cinemas/usermodeling/:username', async (req, res) => {
  const { username } = req.params;
  try {
    const cinemas = await Cinema.findAll();
    const cinemasUserModeled = await userModeling.cinemaUserModeling(cinemas, username);
    res.send(cinemasUserModeled);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get cinema by id
router.get('/cinemas/:id', async (req, res) => {
  try {
    const cinema = await Cinema.findById(req.params.id);
    if (!cinema) return res.sendStatus(404);
    return res.send(cinema);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Update cinema by id
router.patch('/cinemas/:id', auth.enhance, async (req, res) => {
  const updates = Object.keys(req.body);
  const allowedUpdates = ['name', 'ticketPrice', 'city', 'seats', 'seatsAvailable', 'frozenSeats'];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));

  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const cinema = await Cinema.updateById(req.params.id, req.body);
    if (!cinema) return res.sendStatus(404);
    return res.send(cinema);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Delete cinema by id
router.delete('/cinemas/:id', auth.enhance, async (req, res) => {
  try {
    const cinema = await Cinema.deleteById(req.params.id);
    if (!cinema) return res.sendStatus(404);
    return res.send(cinema);
  } catch (e) {
    return res.sendStatus(400);
  }
});

module.exports = router;
