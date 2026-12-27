# PickRush Pickle & Podi Ordering

PickRush is split into two independently installable services in this repository:

- `frontend/` — React 18 and Vite; deploy this folder to Vercel.
- `backend/` — Express, Mongoose, API, catalog/prices, and product images; deploy this folder to Render.

## Run locally

Use Node.js 22.24 or newer. Install dependencies separately:

```sh
npm --prefix backend install
npm --prefix frontend install
```

Keep `MONGODB_URI` in the repository-root `.env` for local development. The backend loads that file explicitly; on Render, configure environment variables in the service settings. Never put MongoDB credentials in a `VITE_` variable.

Start each service in its own terminal:

```sh
npm --prefix backend start
npm --prefix frontend run dev
```

Open the Vite URL (normally `http://localhost:5173`). Set `VITE_API_URL` in `frontend/.env.local` to the backend origin for local development; Vite uses the same value for API requests and its development proxy. The backend connects through Mongoose, loads its catalog and price files, and idempotently seeds products, prices, and zero-quantity inventory before accepting requests. Customer order creation decrements stock transactionally; orders exceeding stock are rejected. Stock orders do not change inventory until the user confirms arrival. MongoDB transactions require a replica set (MongoDB Atlas supports this).

Customer orders require a name, normalized 10-digit mobile number, and address (up to 300 characters). At startup, older orders without an address are backfilled with `Not recorded on legacy order`.

There is no built-in login. This is a single shared app, not a multi-account system. CORS only restricts browser origins; it does not prevent direct API calls. Do not expose the hosted app with real customer data until access to both frontend and API is protected by authentication or an authenticated proxy.

## Deploy to Vercel and Render

Deploy these directories as separate services from the same Git repository:

**Render API**

- **Root Directory:** `backend`
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment:** `NODE_ENV=production`, Render's `PORT`, `MONGODB_URI` (secret), `FRONTEND_ORIGINS` (comma-separated exact Vercel origins), and optionally `MONGODB_DB` (defaults to `daybook`).

**Vercel frontend**

- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment:** `VITE_API_URL` set to the Render API origin, without a trailing slash (for example `https://pickrush-api.onrender.com`).

Set `FRONTEND_ORIGINS` to the exact deployed Vercel origin(s), including `https://` and excluding paths; add preview origins only if required. Product images are served by the Render API. Keep `MONGODB_URI` server-side; `VITE_API_URL` is public configuration, not a secret. Configure MongoDB network access to allow the Render service.

## Prices and catalog

`backend/data/catalog.json` is the bilingual 28-product catalog. Price files use whitespace-separated rows:

```text
productId sizeGrams priceInINR
pickle-01 200 80
```

`backend/data/customer_price.txt` contains customer prices. `backend/data/stock_price.txt` contains supplier costs; its earlier product-name listing is retained, and the loader ignores those non-price lines. Edit numeric rows and restart the API to update the seeded prices.

Customer price rows follow the specified amounts: pickle 200g ₹80 (Garlic ₹90), pickle 400g ₹160 where offered, podi 100g ₹60 except Drumstick Leaves ₹80, Kura Karam 250g ₹110, and Guntur Karam 250g ₹120. Supplier costs provided for all pickles are ₹55/200g and ₹110/400g; podis are ₹30/100g except Drumstick Leaves ₹35, Kura Karam ₹80/250g, and Guntur Karam ₹85/250g. No price conflicts were found in the numeric rows.

The original `backend/data/customer price.txt` is preserved as the product-name/Telugu list. `.gitignore` excludes `.env`.

## Dashboard

The Dashboard provides sales, cost, profit, daily trends, product rankings, paginated order history, a monthly calendar, stock-arrival reminders, and low-stock alerts. Dashboard date boundaries and calendar grouping use `Asia/Kolkata`. Dashboard settings use a general low-stock alert below 5 units and an alert below 10 units for each of the current IST week's top five products. Calendar cells have no delivery markers. Customers have no scheduled delivery date; an order is marked `To be delivered` until a user marks it delivered. Pending stock arrivals are listed in reminders and can be confirmed from that day's calendar panel; inventory changes only after confirmation. Order history omits phone and address; those details are returned only by `GET /api/orders/:id`.

The app opens on Orders and keeps navigation in the left sidebar. On screens below 768px the sidebar is an overlay; at 768px and wider it stays fixed beside the content. The Orders summary is a narrow sticky column from 768px to 1023px, a wider sticky column at 1024px and up, and a safe-area-aware floating action on phones. CSS breakpoints are documented at the top of `frontend/src/styles.css`.

Dashboard API routes include `GET /api/dashboard/summary`, `/sales-by-day`, `/trending`, `/calendar`, `/reminders`, and `/low-stock`, plus paginated `GET /api/orders`.

## Sprite sheet

Install Pillow and run the slicer on the supplied 6×5 sheet:

```sh
python -m pip install -r backend/scripts/requirements.txt
python backend/scripts/slice_sprite_sheet.py backend/data/sprite-sheet.png --grid-box 71,135,1975,2009
```

The grid-box excludes the decorative border in the supplied image. The script writes 28 square PNGs and `backend/public/images/manifest.json`, skips cells 29–30, and prints CSS sprite background positions. For a sheet with no outside frame, omit `--grid-box`.

## Checks

```sh
npm --prefix backend test
npm --prefix frontend run build
```

The development server uses HTTP and is intended for trusted local networks only. Production deployments should use HTTPS and protect both services with authentication/access control.
