# Deploying Sky Light Cinema on Namecheap Shared Hosting (cPanel) + Supabase

This backend now runs entirely on **Supabase (PostgreSQL + Storage)** over standard HTTPS (port `443`), so it works cleanly on **Namecheap Shared Hosting (Stellar / cPanel)** without any blocked MongoDB ports.

---

## Step 1: Set Up Supabase

1. Create a project in [Supabase](https://supabase.com/dashboard).
   - **Recommended for production launch:** Upgrade the Supabase project to **Pro (\$25/mo)** before going live so your database never pauses, gets daily automated backups, 8 GB database storage, and 100 GB Storage bandwidth.
2. In your Supabase Dashboard, go to **SQL Editor → New Query**.
3. Copy and paste the entire contents of `server/supabase/schema.sql` and click **Run**.
   - This creates all 8 tables (`users`, `movies`, `cinemas`, `showtimes`, `reservations`, `seat_locks`, `notify_requests`, `settings`), all performance indexes, the unique double-booking seat constraint, Row Level Security, and the public `uploads` Storage bucket.
4. Go to **Project Settings → API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — *keep this strictly server-side; never put it in `client/`*.

---

## Step 2: Migrate Existing Data (or Seed Fresh)

Update `server/.env` locally with your Supabase credentials:
```env
SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
SUPABASE_STORAGE_BUCKET="uploads"
```

* **If you already have movies/cinemas/users in MongoDB** (keep `MONGODB_URI` in `server/.env` temporarily):
  ```bash
  node server/scripts/migrateMongoToSupabase.js
  ```
* **Or if starting fresh**, create the superadmin account:
  ```bash
  node server/seedAdmin.js
  ```
  *(Default login: `admin` / `SuperSecretAdmin123!` — change the password immediately after logging in!)*

---

## Step 3: Build the React Frontend

On your local machine (or CI), build the production React bundle:

```bash
cd client
npm install
npm run build
```

This creates `client/build/`, which Express automatically serves in production.

---

## Step 4: Deploy to Namecheap Shared Hosting (cPanel)

1. Log in to **Namecheap → cPanel**.
2. Upload your project folder (e.g., into `/home/<cpanel-user>/sky-light-cinema`) using **Git Version Control** or **File Manager** (upload `server/`, `client/build/`, and root `package.json`; **do not upload `node_modules`**).
3. Open **Setup Node.js App** in cPanel and click **Create Application**:
   - **Node.js version:** `18.x` or `20.x` (latest LTS available in cPanel)
   - **Application mode:** `Production`
   - **Application root:** `sky-light-cinema/server`
   - **Application URL:** your domain (e.g., `skylightcinema.com`)
   - **Application startup file:** `src/index.js`
4. Add the **Environment Variables** in the cPanel Node.js App screen (or upload `server/.env`):
   - `NODE_ENV` = `production`
   - `SUPABASE_URL` = `https://YOUR_PROJECT_REF.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = `your-service-role-key`
   - `SUPABASE_STORAGE_BUCKET` = `uploads`
   - `JWT_SECRET` = *(a long random string, e.g. 64 characters)*
   - `CLIENT_URL` = `https://yourdomain.com`
   - `GMAIL_USER` / `GMAIL_PASSWORD` = *(your SMTP credentials)*
   - `PAYHERE_MERCHANT_ID` / `PAYHERE_SECRET` = *(your live PayHere merchant credentials)*
5. Click **Run NPM Install** in cPanel (installs `server/package.json` dependencies).
6. Click **Restart** to start the app.
7. Enable **AutoSSL / Let's Encrypt** in cPanel **SSL/TLS Status** so your site runs on `https://`.

---

## Pre-Launch Verification Checklist

- [ ] Homepage loads movies, hero slider, and offers from Supabase
- [ ] Admin login works and uploading a movie poster stores it in Supabase Storage (`uploads` bucket)
- [ ] Seat selection creates a `seat_locks` row and blocks the same seat in a second browser window
- [ ] Online checkout + PayHere payment confirmation marks reservation `paid`
- [ ] Box-office POS (`/pos`) counter sale, park/hold, recall, settle, and void all work
- [ ] Admin analytics & CSV export work
- [ ] Live PayHere `notify_url` points to `https://yourdomain.com/reservations/payhere/notify`
