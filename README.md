# Daybook — Small Business Register

A simple, responsive sales and inventory register built with React, Vite and browser local storage. It includes a dashboard, sales workflow, product inventory, sales history with a profit calendar, and data backup settings. Product images can be added as optional image URLs in the product form.

## Install and run

1. Install Node.js (the current LTS release is recommended).
2. From this project folder, install dependencies:

   ```sh
   npm install
   ```

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open the local address printed by Vite. To create a production build, run `npm run build`.

## How saved data works

Daybook stores data in the browser's `localStorage` under the key `daybook-business-data-v1`. Products include their current stock. Each completed sale creates a transaction containing a snapshot of the product name, unit, cost price and selling price at the time of sale. Historical revenue and profit are calculated from those snapshots, so editing today's product prices does not change past records.

The first launch creates a small set of sample products. After that, existing saved data is loaded instead of seeding over it. Data stays in the same browser profile on the same device; clearing browser site data, using private browsing, or switching browsers may remove or hide it. Export regular backups from **Settings**.

If existing local data is unreadable, the app shows a warning and uses sample data for the current session without replacing the unreadable value automatically.

## Reset and backup

- **Export backup** downloads a JSON file with products, transactions and preferences.
- **Import a backup** validates a Daybook JSON file, asks for confirmation, and replaces the data saved in this browser.
- **Reset sample data** restores the original example products and clears sales history.
- **Clear all data** removes saved records from this browser after explicit confirmation. Export a backup first if you may need the records later.

## Moving to a backend later

Storage reads and writes are centralized in `src/services/storageService.js`. A future backend can replace the local storage implementation while keeping the UI's business data shape and calculation helpers. Before a production migration, add authentication and authorization, server-side validation, database migrations, backups, audit logging, and a deliberate import/export migration plan. Local browser storage is not encrypted or shared across devices.
