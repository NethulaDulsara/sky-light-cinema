const path = require('path');
const { supabase } = require('../db/supabase');

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';

// Uploads an in-memory Multer file to Supabase Storage and returns its public URL.
const uploadToSupabase = async (folder, file) => {
  if (!file || !file.buffer) {
    throw new Error('No file buffer provided');
  }
  const safeName = path
    .basename(file.originalname || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${folder}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(BUCKET).upload(objectPath, file.buffer, {
    contentType: file.mimetype || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
  return {
    path: objectPath,
    url: data.publicUrl,
  };
};

module.exports = { uploadToSupabase, BUCKET };
