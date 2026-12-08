const multer = require('multer');

// Use memoryStorage so uploaded files can be streamed directly to Supabase Storage
// (works reliably on Namecheap Shared Hosting and ephemeral containers).
const upload = () =>
  multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB max per image
    },
    fileFilter: (req, file, cb) => {
      if (
        file.mimetype === 'image/png' ||
        file.mimetype === 'image/jpg' ||
        file.mimetype === 'image/jpeg' ||
        file.mimetype === 'image/webp'
      ) {
        cb(null, true);
      } else {
        cb(null, false);
        return cb(new Error('Only .png, .jpg, .jpeg and .webp format allowed!'));
      }
    },
  });

module.exports = upload;
