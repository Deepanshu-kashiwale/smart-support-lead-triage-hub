# Smart Support & Lead Triage Hub

A full-stack inquiry management app. Customers submit an inquiry; the backend asks Google Gemini to classify it and generate a summary/reply, then persists the result in PostgreSQL. If AI is unavailable or returns invalid data, the inquiry is still saved with safe fallback values.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: PostgreSQL (`pg`)
- AI: Google Gemini REST API (optional; fallback works without a key)

## Requirements
- Node.js 20+
- PostgreSQL 14+ (local or hosted, e.g. Neon)
- Optional Gemini API key

## Quick start

### 1. Configure environment
Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.
Optionally set `GEMINI_API_KEY`. Without it, submissions use the fallback classification.

Copy `client/.env.example` to `client/.env` if you need a non-default API URL. The default is `http://localhost:4000`.

### 2. Install dependencies
From the project root:

```bash
npm install
npm run install:all
```

### 3. Start the app
Make sure PostgreSQL is running, then:

```bash
npm run dev
```

Frontend: http://localhost:5173  
Backend health check: http://localhost:4000/api/health

The backend automatically creates the `inquiries` table on startup.

## API
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/inquiries` | Create inquiry and run AI triage |
| GET | `/api/inquiries` | List inquiries (optional `?status=New`) |
| GET | `/api/inquiries/:id` | Get one inquiry |
| PATCH | `/api/inquiries/:id/status` | Update status to `New`, `Reviewed`, or `Resolved` |
| DELETE | `/api/inquiries/:id` | Delete inquiry |

### Example POST body
```json
{
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "phone": "+91 9876543210",
  "message": "I need help choosing a plan for my small business."
}
```

## AI behavior
The backend requests strict JSON with:
- `category`: `Sales`, `Support`, `Appointment`, `Billing`, `Spam`, or `Needs Manual Review`
- `urgency`: `Low`, `Medium`, or `High`
- `summary`: short plain-language summary
- `suggested_reply`: customer-facing response

If the Gemini request fails, times out, or cannot be parsed/validated, the inquiry is still stored with:
- category: `Needs Manual Review`
- urgency: `Medium`
- a safe summary and suggested reply

To test fallback, leave `GEMINI_API_KEY` blank or temporarily use an invalid key, restart the backend, and submit an inquiry. The API response includes `aiFallback: true` when fallback data was used.

## Deployment outline
1. Create a hosted PostgreSQL database (Neon/Supabase/etc.) and copy its connection string.
2. Deploy `server` as a Node web service. Set `DATABASE_URL`, `CLIENT_ORIGIN` (your deployed frontend URL), and optionally `GEMINI_API_KEY`.
3. Deploy `client` as a static Vite site. Set `VITE_API_URL` to the deployed backend origin (no trailing slash).
4. Build command: `npm run build` (from `client`); output directory: `dist`.
5. Confirm `/api/health` works, then submit an inquiry and refresh to verify persistence.

For separate service deployments, use the `server` and `client` folders as their respective project roots. You can also deploy from the monorepo root if your host supports root-directory configuration.

## Security notes
- Never commit `.env` files or real API keys.
- Use HTTPS in production.
- Restrict `CLIENT_ORIGIN` to your deployed frontend origin.
- This starter has no authentication, as the assignment requests an open demo. Do not use it for sensitive production customer data without adding authentication and access controls.
