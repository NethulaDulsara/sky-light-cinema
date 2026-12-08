const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { JWT_SECRET } = require('../config');

const getAuthenticatedUser = async req => {
  const header = req.header('Authorization');
  if (!header) throw new Error();
  const token = header.replace('Bearer ', '');
  const decoded = jwt.verify(token, JWT_SECRET);
  const user = await User.findByIdAndToken(decoded._id, token);
  if (!user) throw new Error();
  return { user, token };
};

const simple = async (req, res, next) => {
  try {
    const { user, token } = await getAuthenticatedUser(req);
    req.token = token;
    req.user = user;
    next();
  } catch (e) {
    res.status(401).send({ error: 'Please authenticate.' });
  }
};

const enhance = async (req, res, next) => {
  try {
    const { user, token } = await getAuthenticatedUser(req);
    if (user.role !== 'superadmin') throw new Error();
    req.token = token;
    req.user = user;
    next();
  } catch (e) {
    res.status(401).send({ error: 'Please authenticate.' });
  }
};

// Staff access: any logged-in user whose role is cashier/admin/superadmin.
const staff = async (req, res, next) => {
  try {
    const { user, token } = await getAuthenticatedUser(req);
    if (!['cashier', 'admin', 'superadmin'].includes(user.role)) {
      throw new Error();
    }
    req.token = token;
    req.user = user;
    next();
  } catch (e) {
    res.status(401).send({ error: 'Please authenticate.' });
  }
};

// Attaches req.user when a valid token is present, but never rejects when missing/invalid.
const optional = async (req, res, next) => {
  try {
    const header = req.header('Authorization');
    if (header) {
      const { user, token } = await getAuthenticatedUser(req);
      req.token = token;
      req.user = user;
    }
  } catch (e) {
    // ignore — proceed as a guest
  }
  next();
};

module.exports = { simple, enhance, staff, optional };
