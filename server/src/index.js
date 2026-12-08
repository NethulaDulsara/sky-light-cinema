const express = require('express');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

require('./db/supabase');

// Routes
const userRouter = require('./routes/users');
const movieRouter = require('./routes/movies');
const cinemaRouter = require('./routes/cinema');
const showtimeRouter = require('./routes/showtime');
const reservationRouter = require('./routes/reservation');
const invitationsRouter = require('./routes/invitations');
const settingsRouter = require('./routes/settings');
const seatlocksRouter = require('./routes/seatlocks');
const analyticsRouter = require('./routes/analytics');
const notifyRouter = require('./routes/notify');

const app = express();
app.disable('x-powered-by');
// Required behind Namecheap/cPanel reverse proxy so rate limiting sees real client IPs.
app.set('trust proxy', 1);

const port = process.env.PORT || 8080;

// Security headers (CSP disabled so PayHere checkout, trailers & Supabase Storage images load cleanly).
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Serve static files from the React app
app.use(express.static(path.join(__dirname, '../../client/build')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Restrict CORS to the configured client origin when provided; fall back to '*'
// for local development where the client runs on an arbitrary localhost port.
const allowedOrigin = process.env.CLIENT_URL || '*';

app.use(function(req, res, next) {
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Access-Control-Allow-Headers, Origin,Accept, X-Requested-With, Content-Type, Access-Control-Request-Method, Access-Control-Request-Headers,X-Access-Token,XKey,Authorization'
  );
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// JSON body parser + URL-encoded parser (required for PayHere server-to-server notify webhooks).
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiters for auth & booking endpoints to prevent brute-force and seat-lock spam.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

const bookingLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many booking requests. Please slow down and try again.' },
});

app.use('/users/login', authLimiter);
app.use('/seatlocks', bookingLimiter);
app.use('/reservations', bookingLimiter);

app.use(userRouter);
app.use(movieRouter);
app.use(cinemaRouter);
app.use(showtimeRouter);
app.use(reservationRouter);
app.use(invitationsRouter);
app.use(settingsRouter);
app.use(seatlocksRouter);
app.use(analyticsRouter);
app.use(notifyRouter);

// The "catchall" handler: for any request that doesn't
// match one above, send back React's index.html file.
app.get('/*', (req, res) => {
  const filePath = path.join(__dirname, '../../client/build/index.html');
  res.sendFile(filePath, err => {
    if (err) res.status(404).end();
  });
});

app.listen(port, () => console.log(`app is running in PORT: ${port}`));
