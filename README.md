# DT Restaurant POS (Electron + SQLite)

Production-ready **Windows Desktop Restaurant POS** with modules:

- POS (Dining / Takeaway / Delivery)
- Tables
- Running Bills (retrieve / reprint)
- Delivery Board (New → Preparing → Out → Delivered + rider assign)
- Menu Manager
- Customers
- Reports
- Settings
- Users/Roles
- Backup/Restore

## Tech Stack

- Electron (desktop shell)
- Vanilla JS + Vite (renderer)
- SQLite (`better-sqlite3`)

## UI Highlights

- International POS style 3-column workflow (left category/search, center item grid, right cart/totals/actions)
- Theme: maroon + light maroon + white + black
- 14 accent status/action colors
- Rounded corners, icon actions, clean spacing
- Keyboard shortcuts:
  - `Ctrl+F` focus search
  - `F9` hold bill
  - `F10` pay

## Folder Structure

```text
DT-POS-SOFTWARE/
├─ electron/
│  ├─ main.js            # Desktop window + IPC + services
│  ├─ preload.js         # Secure bridge API
│  └─ db.js              # SQLite schema + sample seed
├─ renderer/
│  ├─ vite.config.js
│  └─ src/
│     ├─ index.html
│     ├─ main.js         # POS screens + interactions + printReceipt()
│     └─ styles.css      # Theme + layout
├─ assets/               # Icons/resources for installer
└─ package.json
```

## Functional Coverage

### POS Core
- Cart add/remove/increase/decrease
- Line notes + order note
- Discount (flat + %)
- Tax + service + delivery charges
- Hold / save bill
- Pay with cash/card/QR/split text entry

### Dining Tables
- Color-coded status cards
- Open table → create order → hold/pay

### Running Bills
- Retrieve running/hold bill
- Reprint receipt

### Delivery Board
- Stage transitions: `new`, `preparing`, `out`, `delivered`
- Rider assignment field per order

### Reporting
- Sales summary (daily)
- Item-wise
- Category-wise
- Discount & tax totals
- Cashier summary

### Settings
- Business profile (logo/name/phone/address/NTN)
- Thermal printer width: 80mm / 58mm

### Users/Roles
- Add and manage users with role + pin

### Backup/Restore
- DB backup to selected `.sqlite/.db`
- Restore from backup file

## Receipt

`printReceipt()` generates professional thermal receipt HTML with print-optimized CSS:

- Logo (optional), business identity, contact, optional NTN
- Receipt #, datetime, order type, table/cashier/customer context
- Item table with notes/addons line
- Totals (subtotal, discount, tax, service, delivery, grand total)
- Payment details (method, paid, change, txn id)
- 80mm default, 58mm supported

## Run Locally

```bash
npm install
npm run dev
```

## Build Windows EXE Installer

1. Ensure Windows machine with Node.js LTS and build tools.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build renderer and Electron installer:
   ```bash
   npm run build
   ```
4. Find installer in `dist/`:
   - `DT-Restaurant-POS-Setup-<version>.exe`

## Sample Data Included

Auto-seeded at first run:
- categories
- menu items
- customers
- users
- tables
- default settings

SQLite DB path at runtime:
- `%APPDATA%/<app>/data/pos.sqlite`
