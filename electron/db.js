const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

function initDb(userDataPath) {
  const dataDir = path.join(userDataPath, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'pos.sqlite');
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT DEFAULT '#9f1239'
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER,
      name TEXT NOT NULL,
      sku TEXT,
      price REAL NOT NULL,
      is_active INTEGER DEFAULT 1,
      note TEXT,
      FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      email TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      pin TEXT,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS dining_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      seats INTEGER DEFAULT 4,
      status TEXT DEFAULT 'available'
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT UNIQUE,
      order_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      table_id INTEGER,
      customer_id INTEGER,
      rider TEXT,
      cashier_id INTEGER,
      discount_type TEXT DEFAULT 'flat',
      discount_value REAL DEFAULT 0,
      tax_percent REAL DEFAULT 0,
      service_charge REAL DEFAULT 0,
      delivery_charge REAL DEFAULT 0,
      order_note TEXT,
      subtotal REAL DEFAULT 0,
      total REAL DEFAULT 0,
      paid REAL DEFAULT 0,
      payment_method TEXT,
      payment_txn_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(table_id) REFERENCES dining_tables(id) ON DELETE SET NULL,
      FOREIGN KEY(customer_id) REFERENCES customers(id) ON DELETE SET NULL,
      FOREIGN KEY(cashier_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      qty REAL NOT NULL,
      unit_price REAL NOT NULL,
      line_note TEXT,
      line_total REAL NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY(item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS shifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      cash_open REAL DEFAULT 0,
      cash_close REAL,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seed(db);
  return { db, dbPath };
}

function seed(db) {
  const hasItems = db.prepare('SELECT COUNT(*) c FROM menu_items').get().c;
  if (hasItems) return;

  const categories = [
    ['Starters', '#f59e0b'],
    ['Main Course', '#0ea5e9'],
    ['Beverages', '#8b5cf6'],
    ['Desserts', '#22c55e']
  ];
  const insertCategory = db.prepare('INSERT INTO categories(name, color) VALUES (?, ?)');
  categories.forEach((c) => insertCategory.run(c[0], c[1]));

  const catRows = db.prepare('SELECT id, name FROM categories').all();
  const catMap = Object.fromEntries(catRows.map((c) => [c.name, c.id]));

  const items = [
    [catMap.Starters, 'Chicken Wings', 'ST-001', 9.99],
    [catMap.Starters, 'Loaded Fries', 'ST-002', 6.5],
    [catMap['Main Course'], 'Beef Burger', 'MC-001', 12.5],
    [catMap['Main Course'], 'Grilled Fish', 'MC-002', 16],
    [catMap.Beverages, 'Fresh Lime', 'BV-001', 3],
    [catMap.Beverages, 'Cold Coffee', 'BV-002', 4],
    [catMap.Desserts, 'Molten Cake', 'DS-001', 5.5]
  ];
  const insertItem = db.prepare('INSERT INTO menu_items(category_id, name, sku, price) VALUES (?, ?, ?, ?)');
  items.forEach((row) => insertItem.run(...row));

  const customers = db.prepare('INSERT INTO customers(name, phone, address) VALUES (?, ?, ?)');
  customers.run('Walk-in Customer', 'N/A', '');
  customers.run('Ali Raza', '+92-300-1112223', 'Gulberg, Lahore');

  const users = db.prepare('INSERT INTO users(name, role, pin) VALUES (?, ?, ?)');
  users.run('Admin', 'Administrator', '1234');
  users.run('Cashier A', 'Cashier', '2222');
  users.run('Waiter 01', 'Waiter', '3333');

  const tables = db.prepare('INSERT INTO dining_tables(name, seats, status) VALUES (?, ?, ?)');
  for (let i = 1; i <= 12; i += 1) tables.run(`T${i}`, 4, 'available');

  const defaultSettings = {
    businessName: 'DT Restaurant',
    phone: '+92-300-0000000',
    address: 'MM Alam Rd, Lahore',
    ntn: '',
    printerWidth: '80',
    logo: ''
  };
  const insertSetting = db.prepare('INSERT INTO settings(key, value) VALUES(?, ?)');
  Object.entries(defaultSettings).forEach(([k, v]) => insertSetting.run(k, v));
}

module.exports = { initDb };
