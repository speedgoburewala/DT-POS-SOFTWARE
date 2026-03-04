const accent = ['#16a34a','#eab308','#f97316','#ef4444','#0ea5e9','#14b8a6','#8b5cf6','#6b7280','#06b6d4','#84cc16','#f43f5e','#a855f7','#10b981','#f59e0b'];

const state = {
  tab: 'pos',
  data: null,
  cart: [],
  currentOrder: {
    order_type: 'dining', status: 'running', discount_type: 'flat', discount_value: 0,
    tax_percent: 0, service_charge: 0, delivery_charge: 0, paid: 0, payment_method: 'cash'
  },
  search: '',
  category: 'all'
};

const app = document.getElementById('app');
const money = (n) => Number(n || 0).toFixed(2);

function mapSettings(arr) {
  return Object.fromEntries(arr.map((s) => [s.key, s.value]));
}

function calcTotals() {
  const subtotal = state.cart.reduce((a, i) => a + i.qty * i.unit_price, 0);
  const d = Number(state.currentOrder.discount_value || 0);
  const disc = state.currentOrder.discount_type === 'percent' ? subtotal * (d / 100) : d;
  const taxable = Math.max(0, subtotal - disc);
  const tax = taxable * (Number(state.currentOrder.tax_percent || 0) / 100);
  const total = taxable + tax + Number(state.currentOrder.service_charge || 0) + Number(state.currentOrder.delivery_charge || 0);
  return { subtotal, disc, tax, total };
}

function render() {
  const { data } = state;
  if (!data) {
    app.innerHTML = '<div class="center">Loading POS...</div>';
    return;
  }
  const tabs = [
    ['pos','POS'],['tables','Tables'],['running','Running Bills'],['delivery','Delivery Board'],['menu','Menu Manager'],
    ['customers','Customers'],['reports','Reports'],['settings','Settings'],['users','Users/Roles'],['backup','Backup/Restore']
  ];

  app.innerHTML = `
    <header class="topbar">
      <h1>DT Restaurant POS</h1>
      <div>${new Date().toLocaleString()}</div>
    </header>
    <nav class="tabs">${tabs.map(([k,v]) => `<button class="${state.tab===k?'active':''}" data-tab="${k}">${v}</button>`).join('')}</nav>
    <main>${renderTab()}</main>
  `;

  app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; render(); });
  bindTabEvents();
}

function renderTab() {
  switch (state.tab) {
    case 'pos': return renderPos();
    case 'tables': return renderTables();
    case 'running': return renderRunning();
    case 'delivery': return renderDelivery();
    case 'menu': return renderMenuManager();
    case 'customers': return renderCustomers();
    case 'reports': return '<section id="reports"></section>';
    case 'settings': return renderSettings();
    case 'users': return renderUsers();
    default: return renderBackup();
  }
}

function renderPos() {
  const cats = [{id:'all',name:'All'}].concat(state.data.categories);
  const items = state.data.menuItems.filter((i) => (state.category==='all'||i.category_id===Number(state.category)) && i.name.toLowerCase().includes(state.search.toLowerCase()));
  const totals = calcTotals();
  const statusBadges = ['Dine-In','Takeaway','Delivery'].map((t, i) => `<span class="badge" style="background:${accent[i]}">${t}</span>`).join('');

  return `
  <section class="layout">
    <aside class="panel left">
      <h3>Categories ${statusBadges}</h3>
      <input id="search" placeholder="Search item (Ctrl+F)" value="${state.search}" />
      <div class="cat-list">${cats.map((c) => `<button class="cat ${String(c.id)===String(state.category)?'active':''}" data-cat="${c.id}">${c.name}</button>`).join('')}</div>
    </aside>

    <section class="panel center-grid">
      ${items.map((i) => `<button class="item" data-add="${i.id}"><strong>${i.name}</strong><small>${money(i.price)}</small></button>`).join('')}
    </section>

    <aside class="panel right">
      <h3>Cart</h3>
      <div class="cart-lines">${state.cart.map((l,idx)=>`
        <div class="line"><div>${l.item_name}<small>${l.line_note||''}</small></div>
        <div>
          <button data-dec="${idx}">-</button><b>${l.qty}</b><button data-inc="${idx}">+</button>
          <button data-note="${idx}">📝</button><button data-rem="${idx}">✕</button>
        </div></div>`).join('') || '<p>No items</p>'}</div>
      <div class="totals">
        <label>Order Type <select id="orderType"><option value="dining">Dining</option><option value="takeaway">Takeaway</option><option value="delivery">Delivery</option></select></label>
        <label>Table <select id="table"> <option value="">--</option>${state.data.tables.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}</select></label>
        <label>Discount <input id="discount" type="number" value="${state.currentOrder.discount_value}"/></label>
        <label>Discount Type <select id="discountType"><option value="flat">Flat</option><option value="percent">%</option></select></label>
        <label>Tax % <input id="tax" type="number" value="${state.currentOrder.tax_percent}"/></label>
        <label>Service <input id="service" type="number" value="${state.currentOrder.service_charge}"/></label>
        <label>Delivery <input id="deliveryCharge" type="number" value="${state.currentOrder.delivery_charge}"/></label>
        <label>Order Note <textarea id="orderNote">${state.currentOrder.order_note || ''}</textarea></label>
        <p>Subtotal: ${money(totals.subtotal)} | Discount: ${money(totals.disc)} | Tax: ${money(totals.tax)}</p>
        <h2>Total: ${money(totals.total)}</h2>
      </div>
      <div class="actions">
        <button id="hold">Hold Bill (F9)</button>
        <button id="pay">Pay (F10)</button>
        <button id="clear">Clear</button>
      </div>
    </aside>
  </section>`;
}

function renderTables() {
  return `<section class="gridcards">${state.data.tables.map((t, i) => `<article class="table-card ${t.status}"><h4>${t.name}</h4><p>Seats: ${t.seats}</p><p>Status: ${t.status}</p><button data-open-table="${t.id}">Open</button><span style="background:${accent[i%accent.length]}"></span></article>`).join('')}</section>`;
}

function renderRunning() {
  return `<section class="list">${state.data.runningOrders.map(o => `<div class="row"><div>#${o.order_no} | ${o.order_type}</div><div>${o.status}</div><div>${money(o.total)}</div><button data-retrieve="${o.id}">Retrieve</button><button data-reprint="${o.id}">Reprint</button></div>`).join('') || 'No running bills'}</section>`;
}

function renderDelivery() {
  const columns = ['new','preparing','out','delivered'];
  return `<section class="kanban">${columns.map((c, i) => `<div><h3 style="color:${accent[i+3]}">${c.toUpperCase()}</h3>${state.data.deliveryOrders.filter(o=>o.status===c).map(o => `<article><b>${o.order_no}</b><p>${money(o.total)}</p><input placeholder="Rider" data-rider="${o.id}" value="${o.rider||''}"/><select data-status="${o.id}">${columns.map(v=>`<option ${v===o.status?'selected':''}>${v}</option>`).join('')}</select></article>`).join('')}</div>`).join('')}</section>`;
}

function renderMenuManager() {
  return `<section><h3>Menu Items</h3><button id="addMenu">Add Item</button>${state.data.menuItems.map(i=>`<div class="row"><span>${i.name}</span><span>${money(i.price)}</span><span>${i.sku||''}</span></div>`).join('')}</section>`;
}

function renderCustomers() {
  return `<section><h3>Customers</h3><button id="addCustomer">Add Customer</button>${state.data.customers.map(c=>`<div class="row"><span>${c.name}</span><span>${c.phone||''}</span><span>${c.address||''}</span></div>`).join('')}</section>`;
}

function renderSettings() {
  const s = mapSettings(state.data.settings);
  return `<section><h3>Business Profile & Printer</h3>
    <div class="form-grid">
    <label>Name<input id="set-businessName" value="${s.businessName||''}"/></label>
    <label>Phone<input id="set-phone" value="${s.phone||''}"/></label>
    <label>Address<input id="set-address" value="${s.address||''}"/></label>
    <label>NTN<input id="set-ntn" value="${s.ntn||''}"/></label>
    <label>Logo URL<input id="set-logo" value="${s.logo||''}"/></label>
    <label>Printer Width<select id="set-printerWidth"><option ${s.printerWidth==='80'?'selected':''}>80</option><option ${s.printerWidth==='58'?'selected':''}>58</option></select></label>
    </div>
    <button id="saveSettings">Save Settings</button>
  </section>`;
}

function renderUsers() {
  return `<section><h3>Users & Roles</h3><button id="addUser">Add User</button>${state.data.users.map(u=>`<div class="row"><span>${u.name}</span><span>${u.role}</span><span>${u.pin||''}</span></div>`).join('')}</section>`;
}

function renderBackup() {
  return `<section><h3>Backup / Restore</h3><button id="backup">Backup DB</button><button id="restore">Restore DB</button></section>`;
}

async function refreshData() {
  state.data = await window.api.bootstrap();
}

function bindTabEvents() {
  if (state.tab === 'pos') bindPos();
  if (state.tab === 'delivery') bindDelivery();
  if (state.tab === 'reports') loadReports();
  if (state.tab === 'settings') bindSettings();
  if (state.tab === 'menu') document.getElementById('addMenu')?.addEventListener('click', addMenu);
  if (state.tab === 'customers') document.getElementById('addCustomer')?.addEventListener('click', addCustomer);
  if (state.tab === 'users') document.getElementById('addUser')?.addEventListener('click', addUser);
  if (state.tab === 'backup') {
    document.getElementById('backup')?.addEventListener('click', async () => alert(`Backup: ${await window.api.backupDb() || 'cancelled'}`));
    document.getElementById('restore')?.addEventListener('click', async () => { await window.api.restoreDb(); await refreshData(); render(); });
  }
  if (state.tab === 'running') {
    document.querySelectorAll('[data-retrieve]').forEach((b) => b.onclick = async () => {
      const order = await window.api.getOrderDetail(Number(b.dataset.retrieve));
      state.currentOrder = order;
      state.cart = order.items.map((i) => ({ item_id: i.item_id, item_name: i.item_name, qty: i.qty, unit_price: i.unit_price, line_note: i.line_note }));
      state.tab = 'pos';
      render();
    });
    document.querySelectorAll('[data-reprint]').forEach((b) => b.onclick = async () => {
      const order = await window.api.getOrderDetail(Number(b.dataset.reprint));
      await printReceipt(order, order.items);
    });
  }
  if (state.tab === 'tables') {
    document.querySelectorAll('[data-open-table]').forEach((b) => b.onclick = () => { state.tab = 'pos'; state.currentOrder.table_id = Number(b.dataset.openTable); render(); });
  }
}

function bindPos() {
  document.getElementById('search').oninput = (e) => { state.search = e.target.value; render(); };
  document.querySelectorAll('[data-cat]').forEach((c) => c.onclick = () => { state.category = c.dataset.cat; render(); });
  document.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => addToCart(Number(b.dataset.add)));
  document.querySelectorAll('[data-inc]').forEach((b) => b.onclick = () => { state.cart[b.dataset.inc].qty += 1; render(); });
  document.querySelectorAll('[data-dec]').forEach((b) => b.onclick = () => { const i = state.cart[b.dataset.dec]; i.qty = Math.max(1, i.qty - 1); render(); });
  document.querySelectorAll('[data-rem]').forEach((b) => b.onclick = () => { state.cart.splice(b.dataset.rem, 1); render(); });
  document.querySelectorAll('[data-note]').forEach((b) => b.onclick = () => { state.cart[b.dataset.note].line_note = prompt('Line note', state.cart[b.dataset.note].line_note || '') || ''; render(); });

  ['orderType','discount','discountType','tax','service','deliveryCharge','orderNote','table'].forEach((id) => {
    const el = document.getElementById(id);
    el.onchange = () => {
      state.currentOrder.order_type = document.getElementById('orderType').value;
      state.currentOrder.table_id = Number(document.getElementById('table').value) || null;
      state.currentOrder.discount_value = Number(document.getElementById('discount').value || 0);
      state.currentOrder.discount_type = document.getElementById('discountType').value;
      state.currentOrder.tax_percent = Number(document.getElementById('tax').value || 0);
      state.currentOrder.service_charge = Number(document.getElementById('service').value || 0);
      state.currentOrder.delivery_charge = Number(document.getElementById('deliveryCharge').value || 0);
      state.currentOrder.order_note = document.getElementById('orderNote').value;
      render();
    };
  });

  document.getElementById('hold').onclick = async () => persistOrder('hold');
  document.getElementById('pay').onclick = async () => persistOrder('paid', true);
  document.getElementById('clear').onclick = () => { state.cart = []; state.currentOrder = { order_type: 'dining', status: 'running', discount_type: 'flat', discount_value: 0, tax_percent: 0, service_charge: 0, delivery_charge: 0, payment_method: 'cash', paid: 0 }; render(); };
}

async function persistOrder(status, payment = false) {
  if (!state.cart.length) return alert('Add item first.');
  const totals = calcTotals();
  const payment_method = payment ? (prompt('Payment method: cash/card/qr/split', 'cash') || 'cash') : null;
  const paid = payment ? Number(prompt('Paid amount', String(totals.total)) || totals.total) : 0;
  const payload = {
    ...state.currentOrder,
    status,
    payment_method,
    paid,
    payment_txn_id: payment ? prompt('Txn ID (optional)', '') : '',
    subtotal: totals.subtotal,
    total: totals.total,
    items: state.cart,
    cashier_id: 1
  };
  const saved = await window.api.saveOrder(payload);
  if (payment) await printReceipt(saved, state.cart);
  await refreshData();
  state.tab = payment ? 'reports' : 'running';
  state.cart = [];
  state.currentOrder = { order_type: 'dining', status: 'running', discount_type: 'flat', discount_value: 0, tax_percent: 0, service_charge: 0, delivery_charge: 0, payment_method: 'cash', paid: 0 };
  render();
}

function addToCart(itemId) {
  const item = state.data.menuItems.find((i) => i.id === itemId);
  const existing = state.cart.find((i) => i.item_id === itemId);
  if (existing) existing.qty += 1;
  else state.cart.push({ item_id: item.id, item_name: item.name, qty: 1, unit_price: item.price, line_note: '' });
  render();
}

function bindDelivery() {
  document.querySelectorAll('[data-status]').forEach((el) => {
    el.onchange = async () => {
      const rider = document.querySelector(`[data-rider='${el.dataset.status}']`)?.value;
      await window.api.updateDeliveryStatus({ orderId: Number(el.dataset.status), status: el.value, rider });
      await refreshData();
      render();
    };
  });
}

async function loadReports() {
  const r = await window.api.reports();
  const holder = document.getElementById('reports');
  holder.innerHTML = `
  <h3>Sales Summary</h3>${table(r.salesSummary)}
  <h3>Item Wise</h3>${table(r.itemWise)}
  <h3>Category Wise</h3>${table(r.categoryWise)}
  <h3>Discount & Tax</h3>${table([r.discountTax])}
  <h3>Cashier Shift</h3>${table(r.cashierShift)}`;
}

function table(rows) {
  if (!rows?.length) return '<p>No data</p>';
  const keys = Object.keys(rows[0]);
  return `<table><thead><tr>${keys.map((k)=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${rows.map((r)=>`<tr>${keys.map((k)=>`<td>${r[k] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

async function addMenu() {
  const name = prompt('Item name'); if (!name) return;
  const price = Number(prompt('Price', '0'));
  await window.api.upsertMenuItem({ name, price, sku: '', note: '', category_id: state.data.categories[0]?.id });
  await refreshData(); render();
}

async function addCustomer() {
  const name = prompt('Customer name'); if (!name) return;
  await window.api.upsertCustomer({ name, phone: prompt('Phone', ''), address: prompt('Address', ''), email: '' });
  await refreshData(); render();
}

async function addUser() {
  const name = prompt('User name'); if (!name) return;
  await window.api.upsertUser({ name, role: prompt('Role', 'Cashier'), pin: prompt('PIN', '0000'), active: 1 });
  await refreshData(); render();
}

function bindSettings() {
  document.getElementById('saveSettings').onclick = async () => {
    const payload = {
      businessName: document.getElementById('set-businessName').value,
      phone: document.getElementById('set-phone').value,
      address: document.getElementById('set-address').value,
      ntn: document.getElementById('set-ntn').value,
      logo: document.getElementById('set-logo').value,
      printerWidth: document.getElementById('set-printerWidth').value
    };
    await window.api.saveSettings(payload);
    await refreshData();
    alert('Settings saved');
  };
}

async function printReceipt(order, items) {
  const settings = mapSettings(state.data.settings);
  const html = `<!doctype html><html><head><style>${receiptCss(settings.printerWidth)}</style></head><body>
    <div class="receipt">
      ${settings.logo ? `<img src="${settings.logo}" class="logo"/>` : ''}
      <h2>${settings.businessName || 'Restaurant'}</h2>
      <p>${settings.phone || ''}<br/>${settings.address || ''}<br/>${settings.ntn ? `NTN: ${settings.ntn}` : ''}</p>
      <hr/>
      <p>Receipt#: ${order.order_no}<br/>Date: ${new Date().toLocaleString()}<br/>Order Type: ${order.order_type}<br/>Table: ${order.table_id || '-'} | Cashier: ${order.cashier_id || '-'}<br/>Customer: ${order.customer_id || 'Walk-in'}</p>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Amt</th></tr></thead><tbody>
        ${items.map(i=>`<tr><td>${i.item_name}<br/><small>${i.line_note||''}</small></td><td>${i.qty}</td><td>${money(i.qty * i.unit_price)}</td></tr>`).join('')}
      </tbody></table>
      <hr/>
      <p>Subtotal: ${money(order.subtotal)}<br/>Discount: ${money(order.discount_value)}<br/>Tax: ${money((order.subtotal - order.discount_value) * (order.tax_percent/100))}<br/>Service: ${money(order.service_charge)}<br/>Delivery: ${money(order.delivery_charge)}<br/><strong>Grand Total: ${money(order.total)}</strong></p>
      <p>Payment: ${order.payment_method || '-'}<br/>Paid: ${money(order.paid)}<br/>Change: ${money((order.paid || 0) - (order.total || 0))}<br/>Txn ID: ${order.payment_txn_id || '-'}</p>
      <p style="text-align:center">Thank you for visiting!</p>
    </div>
  </body></html>`;
  await window.api.printReceipt(html);
}

function receiptCss(width) {
  return `
    @media print {
      @page { size: ${width || 80}mm auto; margin: 2mm; }
      body { margin: 0; font-family: Arial, sans-serif; }
    }
    body{font-family:Arial,sans-serif}.receipt{width:${width || 80}mm}.logo{max-width:30mm;display:block;margin:auto}
    table{width:100%;border-collapse:collapse}th,td{font-size:12px;text-align:left;padding:2px 0}
  `;
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    document.getElementById('search')?.focus();
  }
  if (e.key === 'F9' && state.tab === 'pos') persistOrder('hold');
  if (e.key === 'F10' && state.tab === 'pos') persistOrder('paid', true);
});

(async function init() {
  await refreshData();
  render();
})();
