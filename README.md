<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=220&section=header&text=PickRush&fontSize=64&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Sales%20%7C%20Stock%20%7C%20Delivery%20Tracking&descAlignY=60" alt="PickRush banner" />
</p>

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&duration=3000&pause=1000&color=F7B500&center=true&vCenter=true&width=650&lines=Sales+Calendar;Stock+Ordering;Delivery+Date+Tags;Reminders+Tab" alt="Typing SVG" />
</p>

<p align="center">
  <a href="https://pick-rush-9czq.vercel.app/"><img src="https://img.shields.io/website?url=https%3A%2F%2Fpick-rush-9czq.vercel.app%2F&label=Frontend&logo=vercel" alt="Frontend status" /></a>
  <a href="https://pickrush.onrender.com/health"><img src="https://img.shields.io/website?url=https%3A%2F%2Fpickrush.onrender.com%2Fhealth&label=Backend%20health&logo=render" alt="Backend health status" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D22.24.0-339933?logo=nodedotjs&logoColor=white" alt="Node.js >=22.24.0" />
  <img src="https://img.shields.io/badge/React-%5E18.3.1-61DAFB?logo=react&logoColor=black" alt="React ^18.3.1" />
  <img src="https://img.shields.io/badge/Vite-%5E6.0.5-646CFF?logo=vite&logoColor=white" alt="Vite ^6.0.5" />
  <img src="https://img.shields.io/badge/Express-%5E4.21.2-000000?logo=express&logoColor=white" alt="Express ^4.21.2" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%20%5E9.13.6-47A248?logo=mongoose&logoColor=white" alt="MongoDB with Mongoose ^9.13.6" />
  <img src="https://img.shields.io/badge/Chart.js-%5E4.6.4-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js ^4.6.4" />
</p>

> **Sales, stock, and delivery tracking in one place.**

PickRush is a web app for managing pickle and podi sales, supplier stock orders, inventory, and delivery follow-up. It combines a bilingual product catalog with a sales dashboard, calendar, low-stock alerts, and stock-arrival reminders.

## Quick links

[Live demo](#live-demo) · [Features](#features) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [API](#api-reference) · [Deployment](#deployment) · [Troubleshooting](#troubleshooting)

<a id="live-demo"></a>
## 🌐 Live demo

| Service | URL |
|---|---|
| Frontend (Vercel) | [https://pick-rush-9czq.vercel.app/](https://pick-rush-9czq.vercel.app/) |
| Backend (Render) | [https://pickrush.onrender.com](https://pickrush.onrender.com) |
| Health check | [https://pickrush.onrender.com/health](https://pickrush.onrender.com/health) |

> [!NOTE]
> On Render's free tier, the service may sleep after inactivity. The first request after a sleep can take around 30–60 seconds.

> [!NOTE]
> Screenshot/GIF placeholder: no app screenshots or demo GIFs are currently checked in. Add a sanitized image such as `docs/screenshots/dashboard.png` or `docs/demo.gif` here when available.

<a id="features"></a>
## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🧺 | Bilingual catalog | Shows pickle and podi products with English and Telugu names and pack-size pricing. |
| 🧾 | Customer orders | Validates customer details and order lines; checks and decrements inventory transactionally. |
| 📦 | Stock ordering | Schedules supplier quantities and expected arrival times; received stock is added to inventory after confirmation. |
| 📅 | Sales calendar | Summarizes sales by calendar day and shows pending stock arrivals on their expected dates. |
| 🟨 | Delivery tags | Displays a small yellow, blinking **Delivery** label on a pending stock order's expected date. Reduced-motion preferences disable the blink. |
| 🔔 | Reminders | The Dashboard's Reminders panel shows upcoming and overdue stock arrivals. It is a panel, not a separate sidebar tab. |
| 📊 | Dashboard | Includes sales, cost and profit summaries, trends, product rankings, paginated order history, and low-stock alerts. |

<a id="tech-stack"></a>
## 🧰 Tech stack

![React, Vite, Node.js, Express, MongoDB, CSS, Vercel, and Git icons](https://skillicons.dev/icons?i=react,vite,nodejs,express,mongodb,css,vercel,git)

Versions below are the ranges declared in the package manifests, not claims about the exact deployed patch versions.

| Layer | Technology | Version | Purpose |
|---|---|---:|---|
| Frontend | React / React DOM | `^18.3.1` | UI and component state |
| Frontend build | Vite | `^6.0.5` | Development server and production build |
| Charts | Chart.js | `^4.6.4` | Dashboard charts |
| Icons | lucide-react | `^0.468.0` | UI icons |
| Styling / animation | CSS | — | Responsive layout, gradients, and keyframe animations |
| Backend runtime | Node.js | `>=22.24.0` | JavaScript runtime required by both packages |
| API | Express | `^4.21.2` | REST/JSON API and static product images |
| Database | MongoDB via Mongoose | Mongoose `^9.13.6`; MongoDB server version not pinned | Product, price, inventory, order, and settings persistence |
| Deployment | Vercel / Render | — | Frontend hosting / backend hosting |

<a id="architecture"></a>
## 🏗️ Architecture

```mermaid
flowchart LR
    Browser[Business user browser]
    Vercel[Vercel<br/>React and Vite frontend]
    Render[Render<br/>Express API]
    Mongo[(MongoDB<br/>Mongoose)]
    Files[backend/data<br/>catalog and price files]

    Browser -->|HTTPS| Vercel
    Vercel -->|REST and JSON /api/*| Render
    Vercel -->|GET /images/*| Render
    Render -->|Mongoose reads and writes| Mongo
    Files -->|seed catalog and prices at startup| Render
```

<a id="project-structure"></a>
## 🗂️ Project structure

```text
PickRush/
├── backend/
│   ├── api.js                  # Product, inventory, customer-order, and stock-order routes
│   ├── dashboardApi.js         # Dashboard, calendar, reminders, and order-history routes
│   ├── customerValidation.js   # Customer field and phone validation
│   ├── index.js                # Express setup, CORS, MongoDB startup, and health routes
│   ├── models.js               # Mongoose schemas and collection names
│   ├── pricing.js              # Catalog/price loading and database seeding
│   ├── data/                   # Catalog, price lists, and source sprite sheet
│   ├── public/images/          # Product images served by the API
│   ├── scripts/                # Product-image sprite-sheet utility
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Main pages, navigation, and order flows
│   │   ├── components/Dashboard.jsx
│   │   ├── services/           # API URL, ordering, and dashboard clients
│   │   ├── styles.css          # Responsive styling and animations
│   │   └── utils.js
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── package-lock.json
├── .gitignore
├── README.md
└── README.old.md               # Backup of the README before this update
```

There is no root `package.json`; install and run the frontend and backend separately.

<a id="getting-started"></a>
## 🚀 Getting started

Use Node.js `>=22.24.0`. Clone the repository:

```bash
git clone https://github.com/Himeshkar11/PickRush.git
cd PickRush
```

The backend reads a repository-root `.env` file for local development. Create it with a MongoDB connection string before starting the API:

```dotenv
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
MONGODB_DB=daybook
NODE_ENV=development
```

Install and start the backend in one terminal:

```bash
cd backend
npm ci
npm start
```

Install and start the frontend in a second terminal. Copy `frontend/.env.example` to `.env.local` and set `VITE_API_URL` to `http://localhost:3001` for the local backend:

```bash
cd frontend
npm ci
cp .env.example .env.local
# Set VITE_API_URL=http://localhost:3001 in .env.local
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). For a MongoDB deployment that supports transactions, use a replica set; MongoDB Atlas supports replica sets.

Backend tests and the frontend production build:

```bash
cd backend
npm test
```

```bash
cd frontend
npm run build
```

<a id="environment-variables"></a>
## 🔐 Environment variables

| Variable | Where | Example | Required |
|---|---|---|---|
| `VITE_API_URL` | `frontend/.env.local` or Vercel project settings | `https://pickrush.onrender.com` | Yes for the deployed frontend; use the API origin without a trailing slash |
| `MONGODB_URI` | Repository-root `.env` locally; Render environment settings in production | `mongodb+srv://<user>:<password>@<cluster>/<database>` | Yes |
| `MONGODB_DB` | Repository-root `.env` or Render settings | `daybook` | No; defaults to `daybook` |
| `NODE_ENV` | Backend environment | `production` on Render | Set to `production` for deployment |
| `FRONTEND_ORIGINS` | Backend environment | `https://pick-rush-9czq.vercel.app,https://<preview-origin>.vercel.app` | Yes when `NODE_ENV=production`; exact origins, comma-separated, no trailing slash |
| `PORT` | Render supplies this; local backend defaults to `3001` | `3001` locally | No on Render |

> [!WARNING]
> `MONGODB_URI` contains database credentials. Never commit it, put it in a `VITE_` variable, or expose it in frontend code. Keep it only in the local ignored `.env` or the Render backend's environment settings.

The checked-in `frontend/.env.example` contains a placeholder backend URL; replace it in `.env.local` for local development. `VITE_API_URL` is public frontend configuration and is embedded at build time, so redeploy Vercel after changing it.

<a id="api-reference"></a>
## 🔌 API reference

All API routes are registered by the Express backend. Date-range parameters use `YYYY-MM-DD`; dashboard calendar calculations use `Asia/Kolkata`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Returns a short backend-running message. |
| `GET` | `/health` | Basic health response: `{ "status": "ok" }`. |
| `GET` | `/api/health` | Reports database readiness; returns `503` if MongoDB is not ready. |
| `GET` | `/api/products` | Returns catalog products, prices, and available inventory. |
| `GET` | `/api/inventory` | Returns the product list with available inventory quantities. |
| `POST` | `/api/orders` | Creates a customer order and decrements inventory transactionally. |
| `POST` | `/api/stock-orders` | Creates a stock order with an expected arrival date. |
| `GET` | `/api/stock-orders` | Lists pending stock orders. |
| `PATCH` | `/api/stock-orders/:id/arrive` | Confirms an eligible stock arrival and adds its quantities to inventory. |
| `GET` | `/api/dashboard/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Returns sales, cost, profit, and order-count totals for a date range. |
| `GET` | `/api/dashboard/sales-by-day?from=YYYY-MM-DD&to=YYYY-MM-DD` | Returns daily sales and profit. |
| `GET` | `/api/dashboard/trending?from=YYYY-MM-DD&to=YYYY-MM-DD&category=all` | Returns ranked products for a range; category accepts `all`, `pickle`, or `podi`. |
| `GET` | `/api/dashboard/calendar?month=YYYY-MM` | Returns sales and product totals by day for a calendar month. |
| `GET` | `/api/dashboard/reminders` | Returns upcoming and overdue pending stock arrivals. |
| `GET` | `/api/dashboard/low-stock` | Returns inventory alerts and configured thresholds. |
| `GET` | `/api/orders?from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&limit=20` | Returns paginated order history. |
| `GET` | `/api/orders/:id` | Returns one order's details. |
| `PATCH` | `/api/orders/:id/delivered` | Marks a customer order delivered. |

Product images are also served as static files under `GET /images/*`.

<a id="deployment"></a>
## ☁️ Deployment

Deploy `backend/` and `frontend/` as separate services from this repository.

### Render backend

1. Create a Render Web Service with **Root Directory** `backend`.
2. Set **Build Command** to `npm ci` and **Start Command** to `npm start`.
3. Use Node.js `>=22.24.0`; set the service's **Health Check Path** to `/health`.
4. Add `NODE_ENV=production`, `MONGODB_URI`, and `FRONTEND_ORIGINS` in Render's environment settings. `MONGODB_DB` is optional and defaults to `daybook`; Render provides `PORT`.
5. Allow the Render service to connect to the MongoDB deployment in that provider's network/access settings.

### Vercel frontend

1. Import the repository into Vercel with **Root Directory** `frontend` and framework preset **Vite**.
2. Set **Install Command** to `npm ci`, **Build Command** to `npm run build`, and **Output Directory** to `dist`.
3. Set `VITE_API_URL=https://pickrush.onrender.com` in Vercel's Production environment. Add it to Preview too if preview deployments should use this API.
4. Save the variables and redeploy; Vite reads the value during the frontend build.
5. Verify the backend at [https://pickrush.onrender.com/health](https://pickrush.onrender.com/health), then open the live frontend.

> [!TIP]
> `FRONTEND_ORIGINS` must exactly match the frontend origin, including `https://` and excluding paths or a trailing slash. Add a Vercel preview origin only when you need that preview to call the production API.

<a id="current-status"></a>
## ✅ Current status

- [x] Product catalog, customer order flow, and inventory validation.
- [x] Stock ordering with an expected arrival date and explicit arrival confirmation.
- [x] Sales dashboard, monthly calendar, and delivery-date labels.
- [x] Upcoming and overdue stock-arrival reminders in the Dashboard.
- [x] Low-stock alerts and product/order analytics.
- [x] `/` and `/health` health routes, plus database readiness at `/api/health`.
- [ ] Authentication and user-level access control are not implemented. CORS is not authentication; protect the frontend and API before using them with sensitive customer data.
- [ ] No `LICENSE` file is present, so the repository currently does not declare a license.

<a id="troubleshooting"></a>
## 🛠️ Troubleshooting

<details>
  <summary>Render exits during backend startup</summary>

  Check for the `PickRush startup failed during ...` message in the Render logs. Configuration failures name the missing variable; MongoDB connection, catalog/price initialization, and database migration failures are reported as separate stages. Set `MONGODB_URI` and, when `NODE_ENV=production`, `FRONTEND_ORIGINS`. The MongoDB URI should use the `mongodb+srv://` or `mongodb://` format shown in the environment-variable table. Confirm the database allows connections from Render.
</details>

<details>
  <summary>Render exits with “FRONTEND_ORIGINS must list the allowed Vercel frontend origin(s)”</summary>

  Set `NODE_ENV=production` and a non-empty `FRONTEND_ORIGINS` in the Render backend settings. Use the exact frontend origin(s), separated by commas and without trailing slashes.
</details>

<details>
  <summary>The browser reports a CORS error</summary>

  Confirm `VITE_API_URL` points to the Render API origin and rebuild/redeploy Vercel after changing it. Then ensure the browser's exact frontend origin is included in Render's `FRONTEND_ORIGINS`; include a preview origin only if needed.
</details>

<details>
  <summary>“Cannot GET /” appears</summary>

  The current backend defines `GET /` and should return `PickRush backend is running`. If it does not, confirm you are reaching the current Render deployment and that the service root directory is `backend`. Use `/health` for the health check.
</details>

<details>
  <summary>The first request to Render is slow</summary>

  If the service uses Render's free tier, it may sleep after inactivity. Allow roughly 30–60 seconds for the first request, then retry `/health`.
</details>

<a id="roadmap"></a>
## 🧭 Roadmap

No explicit `TODO`/`FIXME` markers or unfinished feature placeholders were found in the application source. This section will be updated when concrete roadmap items are recorded in the code or project issues.

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=120&section=footer" alt="PickRush footer banner" />
  <br />
  Made with ❤️ by Himeshkar11
</p>
