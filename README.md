# TechBridge — Hardware as a Service (HaaS)

TechBridge is a full-stack B2B hardware subscription platform for the Egyptian business community. Teams can browse PC bundles and laptop workstations priced monthly in **EGP**, submit quote requests, track their request status, and manage incoming requests through an admin panel.

Live site: [https://techbridge-eg.com](https://techbridge-eg.com)

---

## Key Features

- **TechBridge AI Buddy** (floating button across all pages + `/store` shortcut): Bilingual (English/Arabic) hardware advisor powered by Google AI Studio (`google-genai`). Grounds answers in the live active `products` catalog, uses structured JSON outputs, drops any hallucinated product IDs, calculates monthly EGP totals server-side, persists chat in `sessionStorage` per tab, and adds verified picks directly to `/cart`.
- **Hardware Store (`/store`)**: Public catalog of PC bundles and laptop workstations with category and workload filters (`CAD`, `Programming`, `Graphic Design`, `Video Editing`).
- **Cart & Quote Requests (`/cart`)**: Persistent cart in `localStorage` (storing only `{ productId, quantity }`). Submitting a quote request recalculates totals **server-side** from database prices and snapshots unit prices for historical accuracy.
- **Customer Request Tracking (`/my-requests`)**: Authenticated view showing only the signed-in user's submitted requests with color-coded statuses (`Pending`, `Contacted`, `Confirmed`, `Completed`, `Cancelled`).
- **Admin Request Management (`/admin/requests`)**: Protected by backend `require_admin` checks (`ADMIN_EMAILS` allowlist). Admins can view all customer requests, filter by status, and update statuses.
- **Session Authentication (`/signup`, `/login`)**: Passwords hashed with Argon2 (`pwdlib[argon2]`) and stored sessions using `HttpOnly` cookies.
- **Bilingual & RTL Support**: English and Arabic (`i18next`) with Right-to-Left layout mirroring on the marketing site and legal pages (`/terms`, `/privacy`).
- **Responsive & Animated UI**: Built with Tailwind CSS and Framer Motion.

---

## Architecture

- **Frontend**: React 19 + TypeScript + Vite SPA hosted on Spaceship cPanel.
- **Backend API**: FastAPI + SQLAlchemy 2 hosted on FastAPI Cloud (auto-rebuilds when `backend/**` changes on `main`).
- **Database**: Neon PostgreSQL in production (`psycopg` 3 driver with `pool_pre_ping=True` and `pool_recycle=300`); SQLite (`backend/techbridge.db`) by default for local development.
- **Same-Origin API Proxy**:
  - **Production**: Cloudflare Worker proxies `techbridge-eg.com/api/*` (and `www.`) to FastAPI Cloud so auth cookies remain first-party (fixing third-party cookie blocking on iOS WebKit browsers).
  - **Local dev**: Vite proxies `/api/*` to `http://127.0.0.1:8000/*` and strips the `/api` prefix.

---

## Tech Stack

**Frontend**
- React 19, TypeScript, Vite
- `react-router-dom` (client-side routing)
- Tailwind CSS, Framer Motion, Lucide React
- `i18next` & `react-i18next`
- Vitest & Testing Library

**Backend**
- Python 3.12, FastAPI (`fastapi[standard]`)
- SQLAlchemy 2, Pydantic v2, `pydantic-settings`
- `pwdlib[argon2]` (Argon2 password hashing)
- `psycopg[binary]` (PostgreSQL driver)
- `google-genai` (official Gemini API SDK for TechBridge AI Buddy)
- `pytest` (isolated `backend/test.db`)

---

## Project Structure

```text
TechBridge/
├── .github/workflows/
│   ├── ci.yml                # PR checks: pytest + vitest + production build
│   └── deploy.yml            # Auto-deploy dist/ to cPanel on push to main
├── backend/
│   ├── tests/
│   │   ├── conftest.py       # Isolated test.db & deterministic test env
│   │   ├── test_auth.py      # Auth & session tests
│   │   ├── test_products.py  # Catalog & seeding tests
│   │   ├── test_requests.py  # Quote creation, snapshots & user isolation
│   │   ├── test_admin_requests.py # RBAC (401/403), filtering & status updates
│   │   └── test_ai_buddy.py  # Mocked AI Buddy validation, hallucination & error tests
│   ├── ai_buddy.py           # Gemini catalog grounding, structured JSON & verification
│   ├── config.py             # Settings loaded from env / backend/.env
│   ├── database.py           # SQLAlchemy engine & session dependency
│   ├── main.py               # FastAPI app, table creation, optional CORS
│   ├── models.py             # User, LoginSession, Product, QuoteRequest, QuoteRequestItem
│   ├── routers.py            # Auth, catalog, quote request & admin routes
│   ├── schemas.py            # Pydantic request/response schemas
│   ├── security.py           # Password hashing & verification
│   ├── seed.py               # Idempotent script seeding 6 sample products
│   ├── requirements.txt      # Production dependencies
│   ├── requirements-dev.txt  # Dev/test dependencies (-r requirements.txt + pytest)
│   └── .fastapicloudignore   # Excludes local .env, *.db, .venv, tests from deploy
├── src/
│   ├── components/
│   │   ├── sections/         # Navbar, Hero, Catalog, Contact, Footer, etc.
│   │   └── ui/               # Button, Card, Input, WhatsAppButton, AiBuddyWidget
│   ├── lib/
│   │   ├── api.ts            # apiUrl() helper using VITE_API_BASE_URL (default /api)
│   │   ├── store.ts          # Store types, status styles, cart & formatting helpers
│   │   └── store.test.ts     # Vitest tests for store helpers
│   ├── locales/              # English & Arabic translation JSON files
│   ├── pages/                # Home, Store, Cart, MyRequests, AdminRequests, Login, Signup, Terms, Privacy
│   ├── App.tsx               # Router, auth session state, cart persistence
│   ├── i18n.ts               # i18next configuration
│   └── main.tsx              # React entry point
├── public/                   # Static assets (logo, icons)
├── vite.config.ts            # Vite dev server /api proxy & Vitest config
└── README.md
```

---

## API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | Health/welcome message |
| `POST` | `/signup` | Public | Create a new user account |
| `POST` | `/login` | Public | Authenticate and set `HttpOnly` session cookie |
| `POST` | `/logout` | Public | Delete session and clear cookie |
| `GET` | `/me` | User | Return current user (`id`, `name`, `email`, `is_admin`) |
| `GET` | `/products` | Public | List active products (filters: `?category=&use_case=`) |
| `GET` | `/products/{slug}` | Public | Get one active product by slug |
| `POST` | `/requests` | User | Submit a quote request (totals computed server-side) |
| `GET` | `/requests/me` | User | List the signed-in user's own requests |
| `GET` | `/admin/requests` | Admin | List all requests (optional `?status=`) |
| `PATCH` | `/admin/requests/{request_id}/status` | Admin | Update a request's status (`pending`, `contacted`, `confirmed`, `completed`, `cancelled`) |
| `POST` | `/ai-buddy/recommend` | Public | Multi-turn hardware advisor (structured JSON, verified against live DB prices) |

> Note: `is_admin` on `GET /me` is strictly for frontend UI visibility. Access control is enforced on the backend by `require_admin` (`401` if logged out, `403` if email is not in `ADMIN_EMAILS`).

---

## Environment Variables

### Backend (`backend/.env` locally, FastAPI Cloud in production)

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///.../backend/techbridge.db` | Database URL. For PostgreSQL with Psycopg 3, use the `postgresql+psycopg://` prefix. Leave unset locally to use SQLite. |
| `COOKIE_SECURE` | `false` | Set `true` in production (HTTPS). Keep `false` locally. |
| `COOKIE_SAMESITE` | `lax` | Session cookie `SameSite` policy (`lax`, `strict`, or `none`). |
| `CORS_ORIGINS` | `""` | Comma-separated allowed origins (leave empty when using the same-origin `/api` proxy). |
| `ADMIN_EMAILS` | `""` | Comma-separated emails granted admin access (case-insensitive; empty means no admins). |
| `GEMINI_API_KEY` | `""` | Google AI Studio API key (server-side only; never expose in React). |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model code used by TechBridge AI Buddy. |

### Frontend (optional)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Base URL used by `src/lib/api.ts` for all API requests. |

---

## Local Development

### Prerequisites
- Node.js 22+ (or latest LTS) & npm
- Python 3.12+

### 1. Start the Backend
Run from inside `backend/` so sibling imports, `backend/.env`, and `backend/techbridge.db` are picked up properly:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies, seed the 6 sample products (idempotent), and start Uvicorn:

```bash
pip install -r requirements-dev.txt
python seed.py
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs are available at `http://127.0.0.1:8000/docs`.

> On Windows PowerShell, if `npm` scripts are blocked by execution policy, use `npm.cmd` and `npx.cmd`.

### 2. Start the Frontend
From the repository root in a second terminal:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` (or `http://127.0.0.1:5173`). Key routes:
- `/` — Landing page
- `/store` — Hardware catalog
- `/cart` — Cart & quote submission
- `/my-requests` — Customer request history & statuses
- `/admin/requests` — Admin request management *(requires your email in `backend/.env` `ADMIN_EMAILS`)*

---

## Testing & CI/CD

### Run Tests Locally
```bash
# Backend tests (25 tests; uses isolated backend/test.db and cleans it up)
cd backend
python -m pytest -v

# Frontend checks (14 tests + typecheck + production build)
npx vitest run
npm run build
npm run lint
```

### GitHub Actions
- **`CI` (`.github/workflows/ci.yml`)**: Runs on pull requests to `main` — executes `pytest -v` in `backend/`, `npx vitest run`, and `npm run build`.
- **`Deploy to cPanel` (`.github/workflows/deploy.yml`)**: Runs on push/merge to `main` — builds `dist/` with `VITE_API_BASE_URL` defaulting to `/api` and deploys to cPanel via FTPS.
- **FastAPI Cloud**: Connected to GitHub (`Root Directory: backend`, `Build Filter: backend/**`). When new schema tables are added, startup creates missing tables via `Base.metadata.create_all(bind=engine)`. Run `seed.py` against production once to populate the 6 sample products.

---

## Contact & Support

- **Email**: [info@techbridge-eg.com](mailto:info@techbridge-eg.com)
- **Phone**: +20 102 469 2216
- **WhatsApp**: [Chat with an Expert](https://wa.me/201024692216)

---
*Private — All rights reserved © TechBridge Egypt*
