# EduSync AI

EduSync AI is a role-based school portal with admin, teacher, and student modules. The app uses a custom Node.js HTTP server to serve both the frontend pages and the `/api/*` backend routes.

## Local Run

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` and configure values.

3. Start the app:

```bash
npm start
```

4. Open `http://localhost:3000`

## Database Modes

- `DB_PROVIDER=json` uses `db.json` for local development.
- `DB_PROVIDER=mongodb` uses MongoDB.
- `DB_PROVIDER=mysql` uses MySQL.

See [DATABASE_SETUP.md](DATABASE_SETUP.md) for migration details.

## GitHub

This project is ready to be pushed to a dedicated Git repository from this folder. The `.env` file, local logs, and `node_modules` are ignored.

## Deployment Notes

### Netlify

This project does not run as a full app on Netlify as-is because:

- the backend is a custom Node server, not a static frontend
- the app relies on `/api/*` routes served by `server.js`
- `DB_PROVIDER=json` writes to `db.json`, which is not suitable for Netlify's serverless filesystem

### Recommended Production Hosting

- Use Render, Railway, or another Node host for the full app
- Use MongoDB or MySQL in production instead of `DB_PROVIDER=json`
- If you specifically want Netlify, deploy only the frontend there and host the backend separately after adding an external API base URL strategy
