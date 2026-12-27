# PickRush Pickle & Podi Ordering

React 18 and Vite frontend with an Express/Mongoose API. It supports customer orders, supplier stock orders, manually confirmed arrivals, inventory by pack size, and a sales dashboard.

## Run locally

1. Use Node.js 22.24 or newer and install dependencies with `npm install`.
2. Keep `MONGODB_URI` in the project-root `.env`. The URI is only read by the server; never use a `VITE_` variable for database credentials. No app passphrase or account is required.
3. Start the API and frontend together:

   ```sh
   npm start
   ```

4. Open the Vite URL printed in the terminal. On a phone using the same Wi-Fi, open `http://<computer-LAN-IP>:5173`. The app opens directly without a login.

The server connects through Mongoose, loads the catalog and both price files, and idempotently seeds `products`, `prices`, and zero-quantity `inventory` records before accepting requests. Its API binds to the computer only; Vite proxies local API and image requests. Customer order creation decrements stock transactionally; a sale that exceeds stock is rejected. Stock orders do not change inventory until their expected time and the user confirms receipt. MongoDB transactions require a replica set (Atlas clusters support this).

Customer orders require a name, a normalized 10-digit mobile number, and an address (up to 300 characters). On server startup, older customer orders without an address are backfilled with `Not recorded on legacy order` to satisfy the required address schema without changing their sales data.

This is a single shared app instance, not a multi-account system. There is no login: anyone who can access the Vite address on your local network can view and change its records. Use only on a trusted private Wi-Fi network; do not expose the frontend or API to the public internet.

## Prices and catalog

`data/catalog.json` is the bilingual 28-product catalog. Price files use whitespace-separated rows:

```text
productId sizeGrams priceInINR
pickle-01 200 80
```

`customer_price.txt` contains customer prices. `stock_price.txt` contains supplier costs; its earlier product-name listing is retained, and the loader ignores those non-price lines. Edit numeric rows and restart the API to update the seeded prices.

Customer price rows follow the specified amounts: pickle 200g ₹80 (Garlic ₹90), pickle 400g ₹160 where offered, podi 100g ₹60 except Drumstick Leaves ₹80, Kura Karam 250g ₹110, and Guntur Karam 250g ₹120. Supplier costs provided for all pickles are ₹55/200g and ₹110/400g; podis are ₹30/100g except Drumstick Leaves ₹35, Kura Karam ₹80/250g, and Guntur Karam ₹85/250g. No price conflicts were found in the numeric rows.

The original `customer price.txt` is preserved as the product-name/Telugu list. `.gitignore` excludes `.env`.

## Dashboard

The Dashboard provides sales, cost, profit, daily trends, product rankings, paginated order history, a monthly calendar, stock-arrival reminders, and low-stock alerts. Dashboard date boundaries and calendar grouping use `Asia/Kolkata`. Dashboard settings use a general low-stock alert below 5 units and an alert below 10 units for each of the current IST week's top five products. Calendar cells have no delivery markers. Customers have no scheduled delivery date; an order is marked `To be delivered` until a user marks it delivered. Pending stock arrivals are listed in reminders and can be confirmed from that day's calendar panel; inventory changes only after confirmation. Order history omits phone and address; those details are returned only by `GET /api/orders/:id`.

The app opens on Orders and keeps navigation in the left sidebar. On screens below 768px the sidebar is an overlay; at 768px and wider it stays fixed beside the content. The Orders summary is a narrow sticky column from 768px to 1023px, a wider sticky column at 1024px and up, and a safe-area-aware floating action on phones. CSS breakpoints are documented at the top of `src/styles.css`.

Dashboard API routes include `GET /api/dashboard/summary`, `/sales-by-day`, `/trending`, `/calendar`, `/reminders`, and `/low-stock`, plus paginated `GET /api/orders`.

## Sprite sheet

Install Pillow and run the slicer on the supplied 6×5 sheet:

```sh
python -m pip install -r scripts/requirements.txt
python scripts/slice_sprite_sheet.py util/img.png --grid-box 71,135,1975,2009
```

The grid-box excludes the decorative border in the supplied image. The script writes 28 square PNGs and `util/images/manifest.json`, skips cells 29–30, and prints CSS sprite background positions. For a sheet with no outside frame, omit `--grid-box`.

## Checks

```sh
npm test
npm run build
```

The local-network configuration uses HTTP and is intended for trusted Wi-Fi only. Do not expose the API port to the public internet; public deployment requires HTTPS and production-grade session management.
