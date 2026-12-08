const validator = require('validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { supabase, isUuid, throwIfError } = require('../db/supabase');
const { JWT_SECRET } = require('../config');

const VALID_ROLES = ['guest', 'cashier', 'admin', 'superadmin'];

const formatUser = row => {
  if (!row) return null;
  const user = {
    _id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    password: row.password,
    role: row.role,
    facebook: row.facebook || undefined,
    google: row.google || undefined,
    phone: row.phone || undefined,
    imageurl: row.imageurl || undefined,
    tokens: Array.isArray(row.tokens) ? row.tokens : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  Object.defineProperty(user, 'toJSON', {
    enumerable: false,
    value() {
      const obj = { ...this };
      delete obj.password;
      delete obj.tokens;
      return obj;
    },
  });

  return user;
};

const validateAndPrepare = async (data, { isCreate = false } = {}) => {
  const payload = {};

  if (data.name !== undefined) {
    payload.name = String(data.name).trim();
  } else if (isCreate) {
    throw new Error('name is required');
  }

  if (data.username !== undefined) {
    payload.username = String(data.username).trim().toLowerCase();
  } else if (isCreate) {
    throw new Error('username is required');
  }

  if (data.email !== undefined) {
    const email = String(data.email).trim().toLowerCase();
    if (!validator.isEmail(email)) {
      throw new Error('email is invalid');
    }
    payload.email = email;
  } else if (isCreate) {
    throw new Error('email is required');
  }

  if (data.password !== undefined && data.password !== '') {
    const pwd = String(data.password).trim();
    if (pwd.length < 7) {
      throw new Error('Password must be at least 7 characters');
    }
    if (pwd.toLowerCase().includes('password')) {
      throw new Error('Password should not contain word: password');
    }
    payload.password = await bcrypt.hash(pwd, 8);
  }

  if (data.role !== undefined) {
    if (!VALID_ROLES.includes(data.role)) {
      throw new Error('Invalid role');
    }
    payload.role = data.role;
  } else if (isCreate) {
    payload.role = 'guest';
  }

  if (data.phone !== undefined) {
    const phone = data.phone ? String(data.phone).trim() : null;
    if (phone && !validator.isMobilePhone(phone)) {
      throw new Error('Phone is invalid');
    }
    payload.phone = phone;
  }

  if (data.facebook !== undefined) payload.facebook = data.facebook || null;
  if (data.google !== undefined) payload.google = data.google || null;
  if (data.imageurl !== undefined) payload.imageurl = data.imageurl || null;
  if (data.tokens !== undefined) payload.tokens = data.tokens;

  return payload;
};

const User = {
  async create(data) {
    const payload = await validateAndPrepare(data, { isCreate: true });
    const { data: row, error } = await supabase
      .from('users')
      .insert(payload)
      .select()
      .single();
    throwIfError(error);
    return formatUser(row);
  },

  async findAll() {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatUser);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatUser(data);
  },

  async findByIdAndToken(id, token) {
    const user = await this.findById(id);
    if (!user) return null;
    const hasToken = user.tokens.some(t => t && t.token === token);
    return hasToken ? user : null;
  },

  async findOne(filter) {
    let query = supabase.from('users').select('*');
    if (filter.username) query = query.eq('username', String(filter.username).trim().toLowerCase());
    if (filter.email) query = query.eq('email', String(filter.email).trim().toLowerCase());
    if (filter.facebook) query = query.eq('facebook', String(filter.facebook));
    if (filter.google) query = query.eq('google', String(filter.google));
    const { data, error } = await query.maybeSingle();
    throwIfError(error);
    return formatUser(data);
  },

  async updateById(id, updates) {
    if (!isUuid(id)) return null;
    const payload = await validateAndPrepare(updates, { isCreate: false });
    const { data, error } = await supabase
      .from('users')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatUser(data);
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('users')
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatUser(data);
  },

  async generateAuthToken(user) {
    const token = jwt.sign({ _id: String(user._id) }, JWT_SECRET);
    const tokens = [...(user.tokens || []), { token }];
    const { error } = await supabase
      .from('users')
      .update({ tokens })
      .eq('id', user._id);
    throwIfError(error);
    user.tokens = tokens;
    return token;
  },

  async removeToken(user, tokenToRemove) {
    const tokens = (user.tokens || []).filter(t => t && t.token !== tokenToRemove);
    const { error } = await supabase
      .from('users')
      .update({ tokens })
      .eq('id', user._id);
    throwIfError(error);
    user.tokens = tokens;
  },

  async clearTokens(user) {
    const { error } = await supabase
      .from('users')
      .update({ tokens: [] })
      .eq('id', user._id);
    throwIfError(error);
    user.tokens = [];
  },

  async findByCredentials(username, password) {
    const user = await this.findOne({ username });
    if (!user || !user.password) throw new Error('Unable to login');
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error('Unable to login');
    return user;
  },
};

module.exports = User;
