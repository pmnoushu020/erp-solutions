export type SyncMutationType =
  | "CREATE_CLIENT"
  | "UPDATE_CLIENT"
  | "DELETE_CLIENT"
  | "CREATE_INVOICE"
  | "UPDATE_INVOICE"
  | "DELETE_INVOICE"
  | "CREATE_ESTIMATE"
  | "UPDATE_ESTIMATE"
  | "DELETE_ESTIMATE"
  | "CREATE_CREDIT_NOTE"
  | "UPDATE_CREDIT_NOTE"
  | "DELETE_CREDIT_NOTE"
  | "CREATE_REFUND_RECEIPT"
  | "UPDATE_REFUND_RECEIPT"
  | "DELETE_REFUND_RECEIPT"
  | "CREATE_RECURRING_INVOICE"
  | "UPDATE_RECURRING_INVOICE"
  | "DELETE_RECURRING_INVOICE"
  | "CREATE_CLIENT_PAYMENT"
  | "UPDATE_CLIENT_PAYMENT"
  | "DELETE_CLIENT_PAYMENT";

export interface SyncQueueItem {
  id: string;
  clientMutationId: string;
  type: SyncMutationType;
  endpoint: string;
  method: "POST" | "PATCH" | "DELETE";
  payload: Record<string, unknown>;
  tempId?: string;
  targetId?: string;
  label: string;
  status: "PENDING" | "FAILED";
  error?: string;
  createdAt: string;
}

const DB_NAME = "erp_saas_offline_v1";
const DB_VERSION = 4;

const STORES = {
  CLIENTS: "clients",
  INVOICES: "invoices",
  ESTIMATES: "estimates",
  CREDIT_NOTES: "creditNotes",
  REFUND_RECEIPTS: "refundReceipts",
  RECURRING_INVOICES: "recurringInvoices",
  CLIENT_PAYMENTS: "clientPayments",
  WORKSPACE: "workspace",
  SYNC_QUEUE: "syncQueue",
} as const;

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.CLIENTS)) {
        db.createObjectStore(STORES.CLIENTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.INVOICES)) {
        db.createObjectStore(STORES.INVOICES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.ESTIMATES)) {
        db.createObjectStore(STORES.ESTIMATES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.CREDIT_NOTES)) {
        db.createObjectStore(STORES.CREDIT_NOTES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.REFUND_RECEIPTS)) {
        db.createObjectStore(STORES.REFUND_RECEIPTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.RECURRING_INVOICES)) {
        db.createObjectStore(STORES.RECURRING_INVOICES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.CLIENT_PAYMENTS)) {
        db.createObjectStore(STORES.CLIENT_PAYMENTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.WORKSPACE)) {
        db.createObjectStore(STORES.WORKSPACE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: "id" });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function replaceAllInStore<T extends { id: string }>(
  storeName: string,
  items: T[]
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB errors in restricted environments
  }
}

async function putInStore<T extends { id: string }>(
  storeName: string,
  item: T
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

async function getOneFromStore<T>(
  storeName: string,
  id: string
): Promise<T | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export const offlineDb = {
  getClients: <T>() => getAllFromStore<T>(STORES.CLIENTS),
  getClient: <T>(id: string) => getOneFromStore<T>(STORES.CLIENTS, id),
  setClients: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.CLIENTS, items),
  putClient: <T extends { id: string }>(item: T) =>
    putInStore(STORES.CLIENTS, item),
  deleteClient: (id: string) => deleteFromStore(STORES.CLIENTS, id),

  getInvoices: <T>() => getAllFromStore<T>(STORES.INVOICES),
  getInvoice: <T>(id: string) => getOneFromStore<T>(STORES.INVOICES, id),
  setInvoices: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.INVOICES, items),
  putInvoice: <T extends { id: string }>(item: T) =>
    putInStore(STORES.INVOICES, item),
  deleteInvoice: (id: string) => deleteFromStore(STORES.INVOICES, id),

  getEstimates: <T>() => getAllFromStore<T>(STORES.ESTIMATES),
  getEstimate: <T>(id: string) => getOneFromStore<T>(STORES.ESTIMATES, id),
  setEstimates: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.ESTIMATES, items),
  putEstimate: <T extends { id: string }>(item: T) =>
    putInStore(STORES.ESTIMATES, item),
  deleteEstimate: (id: string) => deleteFromStore(STORES.ESTIMATES, id),

  getCreditNotes: <T>() => getAllFromStore<T>(STORES.CREDIT_NOTES),
  getCreditNote: <T>(id: string) => getOneFromStore<T>(STORES.CREDIT_NOTES, id),
  setCreditNotes: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.CREDIT_NOTES, items),
  putCreditNote: <T extends { id: string }>(item: T) =>
    putInStore(STORES.CREDIT_NOTES, item),
  deleteCreditNote: (id: string) => deleteFromStore(STORES.CREDIT_NOTES, id),

  getRefundReceipts: <T>() => getAllFromStore<T>(STORES.REFUND_RECEIPTS),
  getRefundReceipt: <T>(id: string) =>
    getOneFromStore<T>(STORES.REFUND_RECEIPTS, id),
  setRefundReceipts: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.REFUND_RECEIPTS, items),
  putRefundReceipt: <T extends { id: string }>(item: T) =>
    putInStore(STORES.REFUND_RECEIPTS, item),
  deleteRefundReceipt: (id: string) =>
    deleteFromStore(STORES.REFUND_RECEIPTS, id),

  getRecurringInvoices: <T>() => getAllFromStore<T>(STORES.RECURRING_INVOICES),
  getRecurringInvoice: <T>(id: string) =>
    getOneFromStore<T>(STORES.RECURRING_INVOICES, id),
  setRecurringInvoices: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.RECURRING_INVOICES, items),
  putRecurringInvoice: <T extends { id: string }>(item: T) =>
    putInStore(STORES.RECURRING_INVOICES, item),
  deleteRecurringInvoice: (id: string) =>
    deleteFromStore(STORES.RECURRING_INVOICES, id),

  getClientPayments: <T>() => getAllFromStore<T>(STORES.CLIENT_PAYMENTS),
  getClientPayment: <T>(id: string) =>
    getOneFromStore<T>(STORES.CLIENT_PAYMENTS, id),
  setClientPayments: <T extends { id: string }>(items: T[]) =>
    replaceAllInStore(STORES.CLIENT_PAYMENTS, items),
  putClientPayment: <T extends { id: string }>(item: T) =>
    putInStore(STORES.CLIENT_PAYMENTS, item),
  deleteClientPayment: (id: string) =>
    deleteFromStore(STORES.CLIENT_PAYMENTS, id),

  getWorkspace: <T>() => getOneFromStore<T>(STORES.WORKSPACE, "default"),
  setWorkspace: <T extends { id: string }>(ws: T) =>
    putInStore(STORES.WORKSPACE, { ...ws, id: "default" }),

  getQueue: async () => {
    const items = await getAllFromStore<SyncQueueItem>(STORES.SYNC_QUEUE);
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  putQueueItem: (item: SyncQueueItem) => putInStore(STORES.SYNC_QUEUE, item),
  deleteQueueItem: (id: string) => deleteFromStore(STORES.SYNC_QUEUE, id),
  clearQueue: () => replaceAllInStore<SyncQueueItem>(STORES.SYNC_QUEUE, []),
};
