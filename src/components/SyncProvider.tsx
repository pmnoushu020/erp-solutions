"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { offlineDb, type SyncQueueItem } from "@/lib/offline-db";

interface SyncContextValue {
  isOnline: boolean;
  dbConnected: boolean;
  isSyncing: boolean;
  pendingItems: SyncQueueItem[];
  pendingCount: number;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  checkConnectivity: () => Promise<boolean>;
  enqueueMutation: (
    item: Omit<SyncQueueItem, "id" | "status" | "createdAt" | "clientMutationId"> & {
      clientMutationId?: string;
    }
  ) => Promise<SyncQueueItem>;
  syncNow: () => Promise<void>;
  removeQueueItem: (id: string) => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function makeMutationId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `mut_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [dbConnected, setDbConnected] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingItems, setPendingItems] = useState<SyncQueueItem[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const syncingRef = useRef(false);

  const loadQueue = useCallback(async () => {
    const items = await offlineDb.getQueue();
    setPendingItems(items);
    return items;
  }, []);

  const checkConnectivity = useCallback(async (): Promise<boolean> => {
    const browserOnline =
      typeof navigator !== "undefined" ? navigator.onLine : true;
    if (!browserOnline) {
      setIsOnline(false);
      setDbConnected(false);
      return false;
    }

    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        setIsOnline(true);
        setDbConnected(true);
        return true;
      }
      setIsOnline(true);
      setDbConnected(false);
      return false;
    } catch {
      setIsOnline(false);
      setDbConnected(false);
      return false;
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (syncingRef.current) return;
    const queue = await offlineDb.getQueue();
    if (queue.length === 0) {
      setLastSyncedAt(new Date().toISOString());
      return;
    }

    const healthy = await checkConnectivity();
    if (!healthy) return;

    syncingRef.current = true;
    setIsSyncing(true);
    setLastSyncError(null);

    const tempClientIdMap = new Map<string, string>();
    const tempInvoiceIdMap = new Map<string, string>();
    const tempEstimateIdMap = new Map<string, string>();
    const tempCreditNoteIdMap = new Map<string, string>();
    const tempRefundIdMap = new Map<string, string>();
    const tempRecurringIdMap = new Map<string, string>();
    const tempPaymentIdMap = new Map<string, string>();

    try {
      for (const item of queue) {
        const payload: Record<string, unknown> = {
          ...item.payload,
          clientMutationId: item.clientMutationId,
        };

        // Remap temporary offline client/invoice IDs to real DB IDs
        if (
          typeof payload.clientId === "string" &&
          tempClientIdMap.has(payload.clientId)
        ) {
          payload.clientId = tempClientIdMap.get(payload.clientId);
        }
        if (
          typeof payload.invoiceId === "string" &&
          tempInvoiceIdMap.has(payload.invoiceId)
        ) {
          payload.invoiceId = tempInvoiceIdMap.get(payload.invoiceId);
        }

        let endpoint = item.endpoint;
        if (item.targetId) {
          if (tempClientIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempClientIdMap.get(item.targetId)!
            );
          } else if (tempInvoiceIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempInvoiceIdMap.get(item.targetId)!
            );
          } else if (tempEstimateIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempEstimateIdMap.get(item.targetId)!
            );
          } else if (tempCreditNoteIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempCreditNoteIdMap.get(item.targetId)!
            );
          } else if (tempRefundIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempRefundIdMap.get(item.targetId)!
            );
          } else if (tempRecurringIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempRecurringIdMap.get(item.targetId)!
            );
          } else if (tempPaymentIdMap.has(item.targetId)) {
            endpoint = endpoint.replace(
              item.targetId,
              tempPaymentIdMap.get(item.targetId)!
            );
          }
        }

        try {
          const res = await fetch(endpoint, {
            method: item.method,
            headers: { "Content-Type": "application/json" },
            body:
              item.method === "DELETE" ? undefined : JSON.stringify(payload),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const msg = errData.error || `HTTP ${res.status}`;
            await offlineDb.putQueueItem({
              ...item,
              status: "FAILED",
              error: msg,
            });
            setLastSyncError(msg);
            continue;
          }

          const data = await res.json().catch(() => ({}));

          if (item.type === "CREATE_CLIENT" && item.tempId && data.client?.id) {
            tempClientIdMap.set(item.tempId, data.client.id);
            await offlineDb.deleteClient(item.tempId);
            await offlineDb.putClient(data.client);
          }

          if (item.type === "CREATE_INVOICE" && item.tempId && data.invoice?.id) {
            tempInvoiceIdMap.set(item.tempId, data.invoice.id);
            await offlineDb.deleteInvoice(item.tempId);
            await offlineDb.putInvoice(data.invoice);
          }

          if (item.type === "CREATE_ESTIMATE" && item.tempId && data.estimate?.id) {
            tempEstimateIdMap.set(item.tempId, data.estimate.id);
            await offlineDb.deleteEstimate(item.tempId);
            await offlineDb.putEstimate(data.estimate);
          }

          if (item.type === "CREATE_CREDIT_NOTE" && item.tempId && data.creditNote?.id) {
            tempCreditNoteIdMap.set(item.tempId, data.creditNote.id);
            await offlineDb.deleteCreditNote(item.tempId);
            await offlineDb.putCreditNote(data.creditNote);
          }

          if (item.type === "CREATE_REFUND_RECEIPT" && item.tempId && data.refundReceipt?.id) {
            tempRefundIdMap.set(item.tempId, data.refundReceipt.id);
            await offlineDb.deleteRefundReceipt(item.tempId);
            await offlineDb.putRefundReceipt(data.refundReceipt);
          }

          if (item.type === "CREATE_RECURRING_INVOICE" && item.tempId && data.recurringInvoice?.id) {
            tempRecurringIdMap.set(item.tempId, data.recurringInvoice.id);
            await offlineDb.deleteRecurringInvoice(item.tempId);
            await offlineDb.putRecurringInvoice(data.recurringInvoice);
          }

          if (item.type === "CREATE_CLIENT_PAYMENT" && item.tempId && data.clientPayment?.id) {
            tempPaymentIdMap.set(item.tempId, data.clientPayment.id);
            await offlineDb.deleteClientPayment(item.tempId);
            await offlineDb.putClientPayment(data.clientPayment);
          }

          await offlineDb.deleteQueueItem(item.id);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Network error";
          await offlineDb.putQueueItem({
            ...item,
            status: "FAILED",
            error: msg,
          });
          setLastSyncError(msg);
          break;
        }
      }

      // Refresh local cache snapshots after syncing
      try {
        const [
          clientsRes,
          invoicesRes,
          estimatesRes,
          creditNotesRes,
          refundsRes,
          recurringRes,
          paymentsRes,
        ] = await Promise.all([
          fetch("/api/clients"),
          fetch("/api/invoices"),
          fetch("/api/estimates"),
          fetch("/api/credit-notes"),
          fetch("/api/refund-receipts"),
          fetch("/api/recurring-invoices"),
          fetch("/api/client-payments"),
        ]);
        if (clientsRes.ok) {
          const cd = await clientsRes.json();
          if (Array.isArray(cd.clients)) {
            await offlineDb.setClients(cd.clients);
          }
        }
        if (invoicesRes.ok) {
          const id = await invoicesRes.json();
          if (Array.isArray(id.invoices)) {
            await offlineDb.setInvoices(id.invoices);
          }
        }
        if (estimatesRes.ok) {
          const ed = await estimatesRes.json();
          if (Array.isArray(ed.estimates)) {
            await offlineDb.setEstimates(ed.estimates);
          }
        }
        if (creditNotesRes.ok) {
          const cnd = await creditNotesRes.json();
          if (Array.isArray(cnd.creditNotes)) {
            await offlineDb.setCreditNotes(cnd.creditNotes);
          }
        }
        if (refundsRes.ok) {
          const rfd = await refundsRes.json();
          if (Array.isArray(rfd.refundReceipts)) {
            await offlineDb.setRefundReceipts(rfd.refundReceipts);
          }
        }
        if (recurringRes.ok) {
          const rcd = await recurringRes.json();
          if (Array.isArray(rcd.recurringInvoices)) {
            await offlineDb.setRecurringInvoices(rcd.recurringInvoices);
          }
        }
        if (paymentsRes.ok) {
          const payd = await paymentsRes.json();
          if (Array.isArray(payd.clientPayments)) {
            await offlineDb.setClientPayments(payd.clientPayments);
          }
        }
      } catch {
        // Ignore refresh error
      }

      await loadQueue();
      setLastSyncedAt(new Date().toISOString());
      window.dispatchEvent(new Event("erp:synced"));
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [checkConnectivity, loadQueue]);

  const enqueueMutation = useCallback<SyncContextValue["enqueueMutation"]>(
    async (input) => {
      const item: SyncQueueItem = {
        ...input,
        id: makeMutationId(),
        clientMutationId: input.clientMutationId ?? makeMutationId(),
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };
      await offlineDb.putQueueItem(item);
      await loadQueue();
      return item;
    },
    [loadQueue]
  );

  const removeQueueItem = useCallback(
    async (id: string) => {
      await offlineDb.deleteQueueItem(id);
      await loadQueue();
    },
    [loadQueue]
  );

  useEffect(() => {
    loadQueue();
    checkConnectivity().then((ok) => {
      if (ok) syncNow();
    });

    const handleOnline = () => {
      checkConnectivity().then((ok) => {
        if (ok) syncNow();
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      setDbConnected(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const interval = setInterval(() => {
      checkConnectivity().then((ok) => {
        if (ok) {
          offlineDb.getQueue().then((q) => {
            if (q.length > 0) syncNow();
          });
        }
      });
    }, 15000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, [checkConnectivity, loadQueue, syncNow]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        dbConnected,
        isSyncing,
        pendingItems,
        pendingCount: pendingItems.length,
        lastSyncedAt,
        lastSyncError,
        checkConnectivity,
        enqueueMutation,
        syncNow,
        removeQueueItem,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error("useSync must be used within SyncProvider");
  }
  return ctx;
}
