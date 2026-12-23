# BiziK

Digital business cards. Businesses sign up, create cards with a QR code and a call button, and anyone can browse and search them.

**Live:** https://bizik.netlify.app (API on Render's free plan: the first request after a quiet spell can take ~30 s)

![Home page](docs/home.png)
![All cards](docs/cards.png)

## Stack

- **Client** (`BiziK-Client`): React 18, TypeScript, Vite, Tailwind CSS, Formik + Yup, React Router. Hosted on Netlify.
- **Server** (`BiziK-Server`): Node 22, Express, MongoDB (Mongoose), JWT auth, bcrypt, Joi validation, Helmet, rate-limited login and sign-up. Hosted on Render with MongoDB Atlas.

## Features

- Sign up as a regular user or a business; sign in with JWT.
- Business users create, edit and delete their own cards.
- Public directory of all cards with search, a QR code per card and a tap-to-call link.
- Light and dark mode.

## Run locally

Needs Node 22 and a MongoDB connection string.

**Server**

```bash
cd BiziK-Server
npm install
npm start          # http://localhost:8000
```

Create `BiziK-Server/.env`:

| Variable | Required | Meaning |
|---|---|---|
| `db` | yes | MongoDB connection string |
| `secretKey` | yes | secret used to sign JWTs |
| `PORT` | no | default `8000` |
| `CLIENT_ORIGIN` | no | allowed client URLs, comma separated (for example `http://localhost:5173`); unset means any origin |

**Client**

```bash
cd BiziK-Client
npm install
npm start          # http://localhost:5173
```

`BiziK-Client/.env` already points the client at the local server: `REACT_APP_API=http://localhost:8000/api/`.

## API

| Method | Path | Who |
|---|---|---|
| POST | `/api/register` | anyone |
| POST | `/api/login` | anyone |
| GET | `/api/profile` | signed in |
| GET | `/api/cards` (`?q=` searches, `?page=` returns 12 and the total in `X-Total-Count`) | anyone |
| GET | `/api/cards/my-cards` | signed in |
| GET | `/api/cards/:id` | signed in |
| POST / PUT / DELETE | `/api/cards`, `/api/cards/:id` | business owner |

## Tests and build

```bash
cd BiziK-Server && npm test     # node:test
cd BiziK-Client && npm test     # Vitest
cd BiziK-Client && npm run build
```
