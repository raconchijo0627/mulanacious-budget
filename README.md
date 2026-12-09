# Mulanacious Budget

A responsive household budgeting app built with vanilla HTML, CSS, and JavaScript. Real accounts use Vercel Functions and Neon Postgres; Try Demo runs with sample data in memory and does not require an account.

## What you need

- Node.js 20 or newer
- A [Neon](https://neon.tech/) Postgres database (the Vercel Marketplace integration is recommended)
- A Gmail account with 2-Step Verification enabled and a Gmail App Password
- A Vercel account for deployment

## Set up Neon and the database

1. In Vercel, open **Storage** or **Marketplace**, add **Neon**, and connect a database to this project. You can also create a database directly in Neon.
2. Copy the database's pooled connection string into `DATABASE_URL`. Keep the connection string private.
3. In the project folder, install the Node dependencies and create a local environment file:

   ```sh
   npm install
   cp .env.example .env
   ```

4. Open `.env` and set `DATABASE_URL`. Generate an application secret with:

   ```sh
   openssl rand -hex 32
   ```

   Paste the result into `APP_SECRET`. Use a separate, strong value for production.
5. Apply all pending schema migrations to the selected database:

   ```sh
   node --env-file=.env server/migrate.js
   ```

   Run this once per new database and again after updates that add migrations. Applied migrations are skipped. Do not commit `.env`.

## Set up Gmail email codes

1. Enable 2-Step Verification for the Gmail account that will send verification emails.
2. In your Google Account, create an **App Password** for this app. Google may hide App Passwords for accounts managed by an organization or accounts without 2-Step Verification.
3. Set `SMTP_USER` to the Gmail address, `SMTP_APP_PASSWORD` to the generated app password (remove spaces), and `SMTP_FROM` to a sender using that same address. Do not use your regular Gmail password.

The app sends email verification, login codes, password reset codes, and invitation emails through this SMTP account.

## Run locally

Set `APP_ORIGIN` in `.env` to `http://localhost:3000`, then start the app:

```sh
node --env-file=.env server/local.js
```

Open [http://localhost:3000](http://localhost:3000). To try sample data without signing in, use [http://localhost:3000/app.html?demo=1](http://localhost:3000/app.html?demo=1). Demo data stays in memory and is discarded when you exit or reload the demo.

Run the backend validation tests with:

```sh
npm test
```

## Deploy to Vercel

1. Push the project to a GitHub repository and import it in Vercel using **Add New Project**.
2. Select **Other** as the framework preset. No build command is needed; use `.` as the output directory.
3. Add these environment variables in **Project Settings → Environment Variables** for every environment you will use:

   - `DATABASE_URL` — Neon pooled Postgres connection string
   - `APP_SECRET` — a long random secret, different from your local value
   - `APP_ORIGIN` — the exact deployed origin, for example `https://your-project.vercel.app`, with no trailing slash
   - `SMTP_USER` — Gmail sender address
   - `SMTP_APP_PASSWORD` — Gmail App Password
   - `SMTP_FROM` — sender name and address, for example `Mulanacious Budget <you@gmail.com>`

   `DEFAULT_CURRENCY` and `DEFAULT_TIMEZONE` are optional; they default to `PHP` and `Asia/Manila`.
4. Redeploy after setting the variables. Run the database migration against the production `DATABASE_URL` before inviting users to register:

   ```sh
   node --env-file=.env server/migrate.js
   ```

   For this step, put the production connection string in your local `.env`, run the command, then remove it or restore your local database URL. Run pending migrations before deploying code that depends on them. Keep `.env` out of GitHub.
5. Visit the deployed site, create an account, and confirm the verification email arrives. Then test sign-in and the emailed login code.

Vercel serves the static pages and routes `/api/*` requests through the shared function in `api/index.js` using `vercel.json`. No framework build step is required.

## Data and access

- Real account data is stored in Neon and is available across devices after signing in.
- Profile access locks after 15 minutes of inactivity and requires the profile PIN again.
- Demo mode does not contact the database and does not save changes.
- Household roles are enforced by the API: Owners manage the household, Members manage their own entries, and Viewers are read-only.
- Private entries and budgets are visible only to the profile that created them and are excluded from shared totals.
- Use Settings to export or import JSON. Exports contain only records visible to the active profile; importing adds valid records without replacing existing entries.
- Never commit `.env`, database URLs, Gmail App Passwords, or `APP_SECRET`.

Third-party assets for styling, charts, icons, and fonts load from CDNs, so those assets require an internet connection.
