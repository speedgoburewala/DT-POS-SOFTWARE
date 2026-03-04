const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  bootstrap: () => ipcRenderer.invoke('bootstrap'),
  saveOrder: (payload) => ipcRenderer.invoke('save-order', payload),
  getOrderDetail: (orderId) => ipcRenderer.invoke('get-order-detail', orderId),
  updateDeliveryStatus: (payload) => ipcRenderer.invoke('update-delivery-status', payload),
  upsertMenuItem: (payload) => ipcRenderer.invoke('upsert-menu-item', payload),
  upsertCustomer: (payload) => ipcRenderer.invoke('upsert-customer', payload),
  upsertTable: (payload) => ipcRenderer.invoke('upsert-table', payload),
  upsertUser: (payload) => ipcRenderer.invoke('upsert-user', payload),
  saveSettings: (payload) => ipcRenderer.invoke('save-settings', payload),
  reports: () => ipcRenderer.invoke('reports'),
  backupDb: () => ipcRenderer.invoke('backup-db'),
  restoreDb: () => ipcRenderer.invoke('restore-db'),
  printReceipt: (html) => ipcRenderer.invoke('print-receipt', html)
});
