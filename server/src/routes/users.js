const express = require('express');
const upload = require('../utils/multer');
const { uploadToSupabase } = require('../utils/storage');
const User = require('../models/user');
const auth = require('../middlewares/auth');

const router = new express.Router();

// Create a user
router.post('/users', async (req, res) => {
  try {
    const { role } = req.body;
    if (role) throw new Error('you cannot set role property.');
    const user = await User.create(req.body);
    const token = await User.generateAuthToken(user);
    res.status(201).send({ user, token });
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

router.post('/users/photo/:id', auth.simple, upload('users').single('file'), async (req, res, next) => {
  const { file } = req;
  const userId = req.params.id;
  try {
    if (String(req.user._id) !== String(userId) && req.user.role !== 'superadmin') {
      return res.status(403).send({ error: 'Not authorized to update this profile photo.' });
    }
    if (!file) {
      const error = new Error('Please upload a file');
      error.httpStatusCode = 400;
      return next(error);
    }
    const existing = await User.findById(userId);
    if (!existing) return res.sendStatus(404);
    const uploaded = await uploadToSupabase('users', file);
    const user = await User.updateById(userId, { imageurl: uploaded.url });
    res.send({ user, file: { filename: uploaded.path, path: uploaded.url } });
  } catch (e) {
    console.log(e);
    res.status(400).send({ error: e.message || e });
  }
});

// Create a staff account (cashier/admin) — superadmin only.
router.post('/users/staff', auth.enhance, async (req, res) => {
  try {
    const { name, username, email, phone, password, role = 'cashier' } = req.body;
    if (!['cashier', 'admin'].includes(role)) {
      return res.status(400).send({ error: 'Staff role must be cashier or admin.' });
    }
    const user = await User.create({ name, username, email, phone, password, role });
    res.status(201).send({ user });
  } catch (e) {
    res.status(400).send({ error: e.message || 'Could not create staff account.' });
  }
});

// Login User
router.post('/users/login', async (req, res) => {
  try {
    const user = await User.findByCredentials(req.body.username, req.body.password);
    const token = await User.generateAuthToken(user);
    res.send({ user, token });
  } catch (e) {
    res.status(400).send({
      error: { message: 'You have entered an invalid username or password' },
    });
  }
});

router.post('/users/login/facebook', async (req, res) => {
  try {
    const { email, userID, name } = req.body;
    if (!name || !userID) throw new Error('Missing Facebook profile data');
    const nameArray = name.split(' ');

    const user = await User.findOne({ facebook: userID });
    if (!user) {
      const newUser = await User.create({
        name,
        username: nameArray.join('') + userID,
        email,
        facebook: userID,
      });
      const token = await User.generateAuthToken(newUser);
      return res.status(201).send({ user: newUser, token });
    }
    const token = await User.generateAuthToken(user);
    return res.send({ user, token });
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

router.post('/users/login/google', async (req, res) => {
  try {
    const { email, googleId, name } = req.body;
    if (!name || !googleId) throw new Error('Missing Google profile data');
    const nameArray = name.split(' ');

    const user = await User.findOne({ google: googleId });
    if (!user) {
      const newUser = await User.create({
        name,
        username: nameArray.join('') + googleId,
        email,
        google: googleId,
      });
      const token = await User.generateAuthToken(newUser);
      return res.status(201).send({ user: newUser, token });
    }
    const token = await User.generateAuthToken(user);
    return res.send({ user, token });
  } catch (e) {
    return res.status(400).send({ error: e.message || e });
  }
});

// Logout user
router.post('/users/logout', auth.simple, async (req, res) => {
  try {
    await User.removeToken(req.user, req.token);
    res.send({});
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Logout all
router.post('/users/logoutAll', auth.enhance, async (req, res) => {
  try {
    await User.clearTokens(req.user);
    res.send();
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get all users
router.get('/users', auth.enhance, async (req, res) => {
  if (req.user.role !== 'superadmin')
    return res.status(400).send({
      error: 'Only the god can see all the users!',
    });
  try {
    const users = await User.findAll();
    res.send(users);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// User infos
router.get('/users/me', auth.simple, async (req, res) => {
  try {
    res.send(req.user);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Get user by id only for admin
router.get('/users/:id', auth.enhance, async (req, res) => {
  if (req.user.role !== 'superadmin')
    return res.status(400).send({
      error: 'Only the god can see the user!',
    });
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.sendStatus(404);
    res.send(user);
  } catch (e) {
    res.sendStatus(400);
  }
});

// Edit/Update user
router.patch('/users/me', auth.simple, async (req, res) => {
  const updates = Object.keys(req.body);
  const allowedUpdates = ['name', 'phone', 'username', 'email', 'password'];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));
  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const user = await User.updateById(req.user._id, req.body);
    res.send(user);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Admin can update user by id
router.patch('/users/:id', auth.enhance, async (req, res) => {
  if (req.user.role !== 'superadmin')
    return res.status(400).send({
      error: 'Only the god can update the user!',
    });

  const updates = Object.keys(req.body);
  const allowedUpdates = ['name', 'phone', 'username', 'email', 'password', 'role'];
  const isValidOperation = updates.every(update => allowedUpdates.includes(update));
  if (!isValidOperation) return res.status(400).send({ error: 'Invalid updates!' });

  try {
    const user = await User.updateById(req.params.id, req.body);
    if (!user) return res.sendStatus(404);
    res.send(user);
  } catch (e) {
    res.status(400).send({ error: e.message || e });
  }
});

// Delete own account (must come before DELETE /users/:id so 'me' isn't treated as :id)
router.delete('/users/me', auth.simple, async (req, res) => {
  if (req.user.role === 'superadmin')
    return res.status(400).send({
      error: 'The super admin account cannot be self-deleted.',
    });
  try {
    await User.deleteById(req.user._id);
    res.send(req.user);
  } catch (e) {
    res.sendStatus(400);
  }
});

// Delete by id
router.delete('/users/:id', auth.enhance, async (req, res) => {
  if (req.user.role !== 'superadmin')
    return res.status(400).send({
      error: 'Only the god can delete the user!',
    });

  try {
    const user = await User.deleteById(req.params.id);
    if (!user) return res.sendStatus(404);
    res.send({ message: 'User Deleted' });
  } catch (e) {
    res.sendStatus(400);
  }
});

module.exports = router;
