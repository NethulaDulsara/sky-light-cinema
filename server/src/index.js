const express = require('express');
const path = require('path');

if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
} else {
  // Also load server/.env if present on cPanel / Namecheap Shared Hosting
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
}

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
const port = process.env.PORT || 8080;

// Serve static files from the React app
app.use(express.static(path.join(__dirname, '../../client/build')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Restrict CORS to the configured client origin when provided; fall back to '*'
// for local development where the client runs on an arbitrary localhost port.
const allowedOrigin = process.env.CLIENT_URL || '*';

app.use(function(req, res, next) {
  // Website you wish to allow to connect
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);

  // Request methods you wish to allow
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');

  // Request headers you wish to allow
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Access-Control-Allow-Headers, Origin,Accept, X-Requested-With, Content-Type, Access-Control-Request-Method, Access-Control-Request-Headers,X-Access-Token,XKey,Authorization'
  );

  //  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");

  // Pass to next layer of middleware
  next();
});
app.use(express.json());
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

// app.get('/api/test', (req, res) => res.send('Hello World'))

// The "catchall" handler: for any request that doesn't
// match one above, send back React's index.html file.
app.get('/*', (req, res) => {
  const filePath = path.join(__dirname, '../../client/build/index.html');
  res.sendFile(filePath, err => {
    if (err) res.status(404).end();
  });
});
app.listen(port, () => console.log(`app is running in PORT: ${port}`));
