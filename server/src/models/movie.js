const { supabase, isUuid, throwIfError } = require('../db/supabase');

const formatMovie = row => {
  if (!row) return null;
  return {
    _id: row.id,
    title: row.title,
    image: row.image || undefined,
    language: row.language,
    genre: row.genre,
    director: row.director,
    cast: row.cast,
    description: row.description,
    duration: Number(row.duration),
    trailerUrl: row.trailer_url || undefined,
    certification: row.certification || undefined,
    imdbRating: row.imdb_rating != null ? Number(row.imdb_rating) : undefined,
    country: row.country || undefined,
    backdropImage: row.backdrop_image || undefined,
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    releaseDate: row.release_date,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const toDbPayload = (data, { isCreate = false } = {}) => {
  const payload = {};
  const lowerTrim = v => String(v).trim().toLowerCase();

  if (data.title !== undefined) payload.title = lowerTrim(data.title);
  else if (isCreate) throw new Error('title is required');

  if (data.image !== undefined) payload.image = data.image || null;

  if (data.language !== undefined) payload.language = lowerTrim(data.language);
  else if (isCreate) throw new Error('language is required');

  if (data.genre !== undefined) payload.genre = lowerTrim(data.genre);
  else if (isCreate) throw new Error('genre is required');

  if (data.director !== undefined) payload.director = lowerTrim(data.director);
  else if (isCreate) throw new Error('director is required');

  if (data.cast !== undefined) payload.cast = lowerTrim(data.cast);
  else if (isCreate) throw new Error('cast is required');

  if (data.description !== undefined) payload.description = lowerTrim(data.description);
  else if (isCreate) throw new Error('description is required');

  if (data.duration !== undefined) payload.duration = Number(data.duration);
  else if (isCreate) throw new Error('duration is required');

  if (data.trailerUrl !== undefined) payload.trailer_url = data.trailerUrl ? String(data.trailerUrl).trim() : null;
  if (data.certification !== undefined) payload.certification = data.certification ? String(data.certification).trim() : null;
  if (data.imdbRating !== undefined) payload.imdb_rating = data.imdbRating === '' || data.imdbRating == null ? null : Number(data.imdbRating);
  if (data.country !== undefined) payload.country = data.country ? lowerTrim(data.country) : null;
  if (data.backdropImage !== undefined) payload.backdrop_image = data.backdropImage ? String(data.backdropImage).trim() : null;
  if (data.gallery !== undefined) payload.gallery = Array.isArray(data.gallery) ? data.gallery : [];

  if (data.releaseDate !== undefined) payload.release_date = new Date(data.releaseDate).toISOString();
  else if (isCreate) throw new Error('releaseDate is required');

  if (data.endDate !== undefined) payload.end_date = new Date(data.endDate).toISOString();
  else if (isCreate) throw new Error('endDate is required');

  return payload;
};

const Movie = {
  formatMovie,

  async create(data) {
    const payload = toDbPayload(data, { isCreate: true });
    const { data: row, error } = await supabase
      .from('movies')
      .insert(payload)
      .select()
      .single();
    throwIfError(error);
    return formatMovie(row);
  },

  async findAll({ search, genre, language } = {}) {
    let query = supabase.from('movies').select('*');
    if (search) query = query.ilike('title', `%${search}%`);
    if (genre) query = query.ilike('genre', `%${genre}%`);
    if (language) query = query.ilike('language', language);
    const { data, error } = await query.order('created_at', { ascending: false });
    throwIfError(error);
    return (data || []).map(formatMovie);
  },

  async findById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('movies')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    throwIfError(error);
    return formatMovie(data);
  },

  async updateById(id, updates) {
    if (!isUuid(id)) return null;
    const payload = toDbPayload(updates, { isCreate: false });
    const { data, error } = await supabase
      .from('movies')
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatMovie(data);
  },

  async deleteById(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await supabase
      .from('movies')
      .delete()
      .eq('id', id)
      .select()
      .maybeSingle();
    throwIfError(error);
    return formatMovie(data);
  },
};

module.exports = Movie;
