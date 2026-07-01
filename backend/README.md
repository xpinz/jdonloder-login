# JDonloder Auth – Setup Guide

Full-stack login SPA: animated avatar frontend + Express/PostgreSQL/JWT backend.

---

## Project Structure

```
login-revpwd/
├── index.html          ← SPA login page
├── style.css           ← Styles
├── login.js            ← Frontend JS (avatar + API calls)
└── backend/
    ├── server.js       ← Express entry point  (PORT 3001)
    ├── db.js           ← PostgreSQL pool
    ├── routes/
    │   └── auth.js     ← /api/auth/* endpoints
    ├── middleware/
    │   └── verifyToken.js  ← JWT middleware
    ├── init.sql        ← DB schema + seed users
    ├── .env            ← ⚠ Edit this with real values
    ├── .env.example    ← Template
    └── package.json
```

---

## 1 – PostgreSQL Setup

```sql
-- 1. Create the database (run as postgres superuser)
CREATE DATABASE jdonloder_auth;

-- 2. Run the schema + seed
\c jdonloder_auth
\i init.sql
```

Or from PowerShell:
```powershell
psql -U postgres -c "CREATE DATABASE jdonloder_auth;"
psql -U postgres -d jdonloder_auth -f init.sql
```

### Tables created

| Table | Columns |
|-------|---------|
| `users` | `id SERIAL PK`, `username TEXT UNIQUE`, `password TEXT`, `created_at TEXT` |
| `login_history` | `id SERIAL PK`, `username TEXT`, `success TEXT`, `ip_address TEXT`, `user_agent TEXT`, `login_at TEXT` |

> All columns use **TEXT** datatype per requirement.  
> Passwords are stored as **plain text** (no encryption) per requirement.

### Seed users (from `init.sql`)

| username | password |
|----------|----------|
| `admin`  | `admin123` |
| `udomain`| `password` |

---

## 2 – Backend Configuration

Edit `backend/.env`:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=jdonloder_auth
DB_USER=postgres
DB_PASSWORD=your_actual_postgres_password

JWT_SECRET=replace_with_a_long_random_string_here
JWT_EXPIRES_IN=2h

PORT=3001
```

---

## 3 – Start the Backend

```powershell
cd backend
npm start          # production
# OR
npm run dev        # development with auto-reload (nodemon)
```

You should see:
```
╔══════════════════════════════════════════╗
║   JDonloder Auth Backend  – STARTED      ║
║   http://localhost:3001                  ║
╚══════════════════════════════════════════╝
```

---

## 4 – Open the Frontend

Open `index.html` in a browser (via VS Code Live Server or directly).

> The frontend calls `http://localhost:3001/api` — make sure the backend is running first.

---

## 5 – API Reference

### `GET /api/health`
Health check. Returns `{ success: true }`.

---

### `POST /api/auth/register`
Create a new user.

**Body (JSON):**
```json
{ "username": "alice", "password": "alice123" }
```

**Response 201:**
```json
{ "success": true, "user": { "id": 3, "username": "alice", "created_at": "..." } }
```

---

### `POST /api/auth/login`
Verify credentials and receive a JWT.

**Body (JSON):**
```json
{ "username": "udomain", "password": "password" }
```

**Response 200 (success):**
```json
{
  "success": true,
  "token": "<JWT>",
  "user": { "id": 2, "username": "udomain", "created_at": "..." }
}
```

**Response 401 (failure):**
```json
{ "success": false, "message": "failed to login. username or password incorrect" }
```

The frontend uses the PRD odd/even click counter to colour this message red or black.

---

### `GET /api/auth/profile` *(protected)*
Returns current user from JWT.

**Headers:** `Authorization: Bearer <token>`

---

### `GET /api/auth/history` *(protected)*
Returns last 50 login attempts for the authenticated user.

**Headers:** `Authorization: Bearer <token>`

---

## 6 – PRD Behaviour

| Click # | Server response | Error colour |
|---------|-----------------|--------------|
| 1st, 3rd, 5th… (odd) | failure | 🔴 Red |
| 2nd, 4th, 6th… (even) | failure | ⚫ Black |
| any | success | 🟢 Green "Welcome" message |

JWT is stored in `localStorage` as `jd_token`.
