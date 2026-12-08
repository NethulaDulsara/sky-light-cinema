const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./src/models/user');

(async () => {
  console.log('Creating superadmin user in Supabase...');
  try {
    await User.create({
      name: 'Admin User',
      username: 'admin',
      email: 'admin@skylightcinema.com',
      password: 'SuperSecretAdmin123!',
      role: 'superadmin',
      phone: '1234567890',
    });
    console.log('Admin user successfully created!');
  } catch (e) {
    if (e.code === '23505') {
      console.log('Admin user already exists.');
    } else {
      console.error('Error creating user:', e.message || e);
      process.exitCode = 1;
    }
  }
  process.exit();
})();
