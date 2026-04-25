# Database Migration Guide

## 1) Install dependencies

```bash
npm install
```

## 2) Choose database provider

Copy `.env.example` to `.env` and set:

- `DB_PROVIDER=json` for old file mode
- `DB_PROVIDER=mongodb` for MongoDB
- `DB_PROVIDER=mysql` for MySQL

## 3) Optional: Google Login setup

Set in `.env`:

- `GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com`

After this, login page par Google button show hoga.
Google login sirf registered email + selected role par allow hoga.
Password login disabled hai; sign-in only Google se hoga.

## 4) MongoDB setup

Set:

- `MONGO_URI`
- `MONGO_DB_NAME`

Migrate existing data from `db.json`:

```bash
npm run migrate:mongo
```

Start server:

```bash
npm start
```

## 5) MySQL setup

Run schema file first:

- `sql/mysql_schema.sql`

Set:

- `MYSQL_HOST`
- `MYSQL_PORT`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `MYSQL_DATABASE`

Migrate existing data from `db.json`:

```bash
npm run migrate:mysql
```

Start server:

```bash
npm start
```

## Notes

- Frontend code same rahega; only backend provider change hota hai.
- Login and admin overview APIs both MongoDB/MySQL pe work karenge after migration.
