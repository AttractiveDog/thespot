## thespot API server

TypeScript Express API with MongoDB and JWT auth.

### Requirements
- Node.js 18+
- MongoDB 6+

### Setup
```bash
cd server
npm install
# Create a .env file in server/ with the variables below
```

### Environment variables
Set these in `server/.env`:

```
PORT=4000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/thespot
JWT_SECRET=replace_with_a_secure_random_string
# CORS: set to your Expo dev URL or * for local dev
CORS_ORIGIN=*
```

### Run
```bash
npm run dev
# API at http://localhost:4000
```

### Health
- GET `/health` → `{ ok: true }`

### Auth
- POST `/auth/register`
  - body: `{ "email": string, "password": string }`
  - 201: `{ token, user: { id, email } }`
  - 409 if email exists

- POST `/auth/login`
  - body: `{ "email": string, "password": string }`
  - 200: `{ token, user: { id, email } }`
  - 401 on invalid credentials

- GET `/auth/me`
  - headers: `Authorization: Bearer <token>`
  - 200: `{ user: { id, email } }`

### Using from Expo
- iOS simulator: base URL `http://localhost:4000`
- Android emulator: base URL `http://10.0.2.2:4000`
- Physical device: use your LAN IP, e.g. `http://192.168.1.10:4000`

### Notes
- Use a strong `JWT_SECRET` in production.
- Restrict `CORS_ORIGIN` to your app’s origins in production.


