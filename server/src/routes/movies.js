const express = require('express');
const auth = require('../middlewares/auth');
const upload = require('../utils/multer');
const { uploadToSupabase } = require('../utils/storage');
const Movie = require('../models/movie');
const userModeling = require('../utils/userModeling');

const router = new express.Router();

// Create a movie
router.post('/movies', auth.enhance, async (req, res) => {
  try {
    const movie = await Movie.create(req.body);
    res.status(201).send(movie);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

router.post(
  '/movies/photo/:id',
  auth.enhance,
  upload('movies').single('file'),
  async (req, res, next) => {
    const { file } = req;
    const movieId = req.params.id;
    try {
      if (!file) {
        const error = new Error('Please upload a file');
        error.httpStatusCode = 400;
        return next(error);
      }
      const existing = await Movie.findById(movieId);
      if (!existing) return res.sendStatus(404);
      const uploaded = await uploadToSupabase('movies', file);
      const movie = await Movie.updateById(movieId, { image: uploaded.url });
      res.send({ movie, file: { filename: uploaded.path, path: uploaded.url } });
    } catch (e) {
      console.log(e);
      res.status(400).send({ error: e.message || e });
    }
  }
);

// Get all movies, with optional search/filter query params:
//   ?search=<title substring>&genre=<g>&language=<l>
router.get('/movies', async (req, res) => {
  try {
    const { search, genre, language } = req.query;
    const movies = await Movie.findAll({ search, genre, language });
    res.send(movies);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Movies User modeling (Get Movies Suggestions)
router.get('/movies/usermodeling/:username', async (req, res) => {
  const { username } = req.params;
  try {
    const moviesUserModeled = await userModeling.moviesUserModeling(username);
    res.send(moviesUserModeled);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get movie by id
router.get('/movies/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.sendStatus(404);
    return res.send(movie);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Update movie by id
router.put('/movies/:id', auth.enhance, async (req, res) => {
  const updates = Object.keys(req.body);
  const allowedUpdates = [
    'title',
    'image',
    'language',
    'genre',
    'director',
    'cast',
    'description',
    'duration',
    'releaseDate',
    'endDate',
    'trailerUrl',
    'certification',
    'imdbRating',
    'country',
    'backdropImage',
    'gallery',
  ];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));

  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const movie = await Movie.updateById(req.params.id, req.body);
    return !movie ? res.sendStatus(404) : res.send(movie);
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Delete movie by id
router.delete('/movies/:id', auth.enhance, async (req, res) => {
  try {
    const movie = await Movie.deleteById(req.params.id);
    return !movie ? res.sendStatus(404) : res.send(movie);
  } catch (e) {
    return res.sendStatus(400);
  }
});

module.exports = router;
