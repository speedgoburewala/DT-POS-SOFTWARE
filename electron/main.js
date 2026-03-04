const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const dayjs = require('dayjs');
const { initDb } = require('./db');

let db;
let dbPath;

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1280,
    minHeight: 800,
    backgroundColor: '#f5f5f6',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '../renderer/dist/index.html'));
  }
}

function calcOrderTotal(order) {
  const discount = order.discount_type === 'percent'
    ? order.subtotal * (order.discount_value / 100)
    : order.discount_value;
  const taxedBase = Math.max(0, order.subtotal - discount);
  const tax = taxedBase * (order.tax_percent / 100);
  return Number((taxedBase + tax + order.service_charge + order.delivery_charge).toFixed(2));
}

function registerIpc() {
  ipcMain.handle('bootstrap', () => {
    return {
      categories: db.prepare('SELECT * FROM categories ORDER BY name').all(),
      menuItems: db.prepare('SELECT * FROM menu_items WHERE is_active = 1 ORDER BY name').all(),
      customers: db.prepare('SELECT * FROM customers ORDER BY name').all(),
      tables: db.prepare('SELECT * FROM dining_tables ORDER BY name').all(),
      users: db.prepare('SELECT * FROM users WHERE active = 1 ORDER BY name').all(),
      settings: db.prepare('SELECT key, value FROM settings').all(),
      runningOrders: db.prepare("SELECT * FROM orders WHERE status IN ('running','hold') ORDER BY id DESC").all(),
      deliveryOrders: db.prepare("SELECT * FROM orders WHERE order_type='delivery' AND status IN ('new','preparing','out','delivered') ORDER BY id DESC").all()
    };
  });

  ipcMain.handle('save-order', (_, payload) => {
    const orderNo = payload.order_no || `RCP-${dayjs().format('YYMMDD')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;

    const subtotal = payload.items.reduce((acc, item) => acc + item.qty * item.unit_price, 0);
    const order = {
      ...payload,
      subtotal,
      total: 0
    };
    order.total = calcOrderTotal(order);

    const tx = db.transaction(() => {
      let orderId = payload.id;
      if (orderId) {
        db.prepare(`
          UPDATE orders SET
            order_type=@order_type, status=@status, table_id=@table_id, customer_id=@customer_id, rider=@rider,
            cashier_id=@cashier_id, discount_type=@discount_type, discount_value=@discount_value, tax_percent=@tax_percent,
            service_charge=@service_charge, delivery_charge=@delivery_charge, order_note=@order_note,
            subtotal=@subtotal, total=@total, paid=@paid, payment_method=@payment_method, payment_txn_id=@payment_txn_id,
            updated_at=CURRENT_TIMESTAMP
          WHERE id=@id
        `).run(order);
        db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);
      } else {
        const result = db.prepare(`
          INSERT INTO orders(order_no, order_type, status, table_id, customer_id, rider, cashier_id, discount_type, discount_value,
            tax_percent, service_charge, delivery_charge, order_note, subtotal, total, paid, payment_method, payment_txn_id)
          VALUES (@order_no, @order_type, @status, @table_id, @customer_id, @rider, @cashier_id, @discount_type, @discount_value,
            @tax_percent, @service_charge, @delivery_charge, @order_note, @subtotal, @total, @paid, @payment_method, @payment_txn_id)
        `).run({ ...order, order_no: orderNo });
        orderId = result.lastInsertRowid;
      }

      const insertItem = db.prepare(`INSERT INTO order_items(order_id, item_id, item_name, qty, unit_price, line_note, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      order.items.forEach((item) => {
        insertItem.run(orderId, item.item_id, item.item_name, item.qty, item.unit_price, item.line_note || '', item.qty * item.unit_price);
      });

      if (order.table_id) {
        const tableStatus = order.status === 'paid' ? 'available' : 'occupied';
        db.prepare('UPDATE dining_tables SET status = ? WHERE id = ?').run(tableStatus, order.table_id);
      }
      return orderId;
    });

    const orderId = tx();
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  });

  ipcMain.handle('get-order-detail', (_, orderId) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    return { ...order, items };
  });

  ipcMain.handle('update-delivery-status', (_, { orderId, status, rider }) => {
    db.prepare('UPDATE orders SET status = ?, rider = ?, updated_at=CURRENT_TIMESTAMP WHERE id = ?').run(status, rider || null, orderId);
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  });

  ipcMain.handle('upsert-menu-item', (_, payload) => {
    if (payload.id) {
      db.prepare('UPDATE menu_items SET category_id=?, name=?, sku=?, price=?, note=?, is_active=? WHERE id=?')
        .run(payload.category_id, payload.name, payload.sku, payload.price, payload.note, payload.is_active ?? 1, payload.id);
    } else {
      db.prepare('INSERT INTO menu_items(category_id, name, sku, price, note, is_active) VALUES(?,?,?,?,?,?)')
        .run(payload.category_id, payload.name, payload.sku, payload.price, payload.note, payload.is_active ?? 1);
    }
    return db.prepare('SELECT * FROM menu_items ORDER BY name').all();
  });

  ipcMain.handle('upsert-customer', (_, payload) => {
    if (payload.id) db.prepare('UPDATE customers SET name=?, phone=?, address=?, email=? WHERE id=?').run(payload.name, payload.phone, payload.address, payload.email, payload.id);
    else db.prepare('INSERT INTO customers(name, phone, address, email) VALUES (?,?,?,?)').run(payload.name, payload.phone, payload.address, payload.email);
    return db.prepare('SELECT * FROM customers ORDER BY name').all();
  });

  ipcMain.handle('upsert-table', (_, payload) => {
    if (payload.id) db.prepare('UPDATE dining_tables SET name=?, seats=?, status=? WHERE id=?').run(payload.name, payload.seats, payload.status, payload.id);
    else db.prepare('INSERT INTO dining_tables(name, seats, status) VALUES(?,?,?)').run(payload.name, payload.seats, payload.status || 'available');
    return db.prepare('SELECT * FROM dining_tables ORDER BY name').all();
  });

  ipcMain.handle('upsert-user', (_, payload) => {
    if (payload.id) db.prepare('UPDATE users SET name=?, role=?, pin=?, active=? WHERE id=?').run(payload.name, payload.role, payload.pin, payload.active ?? 1, payload.id);
    else db.prepare('INSERT INTO users(name, role, pin, active) VALUES(?,?,?,?)').run(payload.name, payload.role, payload.pin, payload.active ?? 1);
    return db.prepare('SELECT * FROM users ORDER BY name').all();
  });

  ipcMain.handle('save-settings', (_, settings) => {
    const upsert = db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    const tx = db.transaction((entries) => entries.forEach(([k, v]) => upsert.run(k, String(v ?? ''))));
    tx(Object.entries(settings));
    return db.prepare('SELECT key, value FROM settings').all();
  });

  ipcMain.handle('reports', () => {
    return {
      salesSummary: db.prepare(`SELECT date(created_at) as date, COUNT(*) orders, ROUND(SUM(total),2) total
        FROM orders WHERE status='paid' GROUP BY date(created_at) ORDER BY date DESC LIMIT 15`).all(),
      itemWise: db.prepare(`SELECT item_name, ROUND(SUM(qty),2) qty, ROUND(SUM(line_total),2) sales
        FROM order_items oi JOIN orders o ON oi.order_id=o.id WHERE o.status='paid' GROUP BY item_name ORDER BY sales DESC`).all(),
      categoryWise: db.prepare(`SELECT c.name category, ROUND(SUM(oi.line_total),2) sales FROM order_items oi
        JOIN menu_items m ON oi.item_id = m.id
        JOIN categories c ON m.category_id = c.id
        JOIN orders o ON oi.order_id=o.id
        WHERE o.status='paid'
        GROUP BY c.name ORDER BY sales DESC`).all(),
      discountTax: db.prepare(`SELECT ROUND(SUM(discount_value),2) discount, ROUND(SUM((subtotal-discount_value) * (tax_percent/100)),2) tax
        FROM orders WHERE status='paid'`).get(),
      cashierShift: db.prepare(`SELECT u.name cashier, COUNT(o.id) bills, ROUND(SUM(o.total),2) total
        FROM orders o LEFT JOIN users u ON o.cashier_id=u.id WHERE o.status='paid'
        GROUP BY o.cashier_id ORDER BY total DESC`).all()
    };
  });

  ipcMain.handle('backup-db', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      defaultPath: `pos-backup-${dayjs().format('YYYYMMDD-HHmm')}.sqlite`,
      filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }]
    });
    if (canceled || !filePath) return null;
    fs.copyFileSync(dbPath, filePath);
    return filePath;
  });

  ipcMain.handle('restore-db', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }]
    });
    if (canceled || !filePaths.length) return null;
    db.close();
    fs.copyFileSync(filePaths[0], dbPath);
    ({ db } = initDb(app.getPath('userData')));
    return true;
  });

  ipcMain.handle('print-receipt', (_, html) => {
    const win = new BrowserWindow({ show: false });
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    win.webContents.on('did-finish-load', () => {
      win.webContents.print({ silent: false, printBackground: true });
    });
    return true;
  });
}

app.whenReady().then(() => {
  ({ db, dbPath } = initDb(app.getPath('userData')));
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
