"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Save,
  ArrowLeft,
  FolderPlus,
  X,
  CheckCircle2,
  BookOpen,
  FileText,
  Plus,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { AmountInput } from "./AmountInput";
import { SearchableSelect } from "./SearchableSelect";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientRecord } from "./ClientForm";
import type { ClientPaymentStatusType } from "./ClientPaymentsList";
import { toDateInputValue } from "@/lib/format";

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  currency: string;
  total: string | number;
  paidAmount: string | number;
  client: { id: string };
}

interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  parentCode: string | null;
  isGroup: boolean;
  isActive: boolean;
  description?: string | null;
}

interface TreasuryBankOption {
  id: string;
  accountCode: string;
  type: string;
  name: string;
  nameAr: string | null;
  bankName: string | null;
  accountNumber: string | null;
  currency: string;
  isDefault: boolean;
  isActive: boolean;
  chartAccountId: string | null;
}

interface DepositChoice {
  key: string; // e.g. "treasury:<id>" or "coa:<id>"
  label: string;
  keywords: string;
  chartAccountId: string;
  treasuryId: string | null;
}

type LedgerFilterGroup =
  | "ALL"
  | "CLIENT"
  | "INCOME"
  | "CAPITAL_LIAB"
  | "SUPPLIER_EXP"
  | "OTHER";

interface SavedLedgerReceipt {
  id: string;
  entryNumber: string;
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  depositLabel: string;
  amount: number;
  currency: string;
  entryDate: string;
}

const ACCOUNT_TYPE_OPTIONS = [
  { value: "INCOME", en: "Income / Revenue", ar: "إيرادات" },
  { value: "LIABILITY", en: "Liability / Payable / Loan", ar: "التزامات / قروض" },
  { value: "EQUITY", en: "Equity / Capital", ar: "حقوق الملكية / رأس المال" },
  { value: "ASSET", en: "Asset / Receivable / Cash / Bank", ar: "أصول / ذمم مدينة / نقد / بنك" },
  { value: "EXPENSE", en: "Expense", ar: "مصروفات" },
];

export function ClientPaymentForm() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";
  const { workspace, activeLanguages } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();
  const showArabicFields =
    isAr || activeLanguages.some((l) => l.code === "ar");
  const companyCurrency = workspace.defaultCurrency || "SAR";

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [accounts, setAccounts] = useState<ChartAccountOption[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryBankOption[]>([]);
  const [clientLedgerLinks, setClientLedgerLinks] = useState<
    Record<string, string>
  >({});

  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilterGroup>("ALL");
  const [loadingData, setLoadingData] = useState(true);

  const [selectedLedgerId, setSelectedLedgerId] = useState("");
  const [selectedDepositKey, setSelectedDepositKey] = useState("");
  const [depositManual, setDepositManual] = useState(false);
  const [invoiceId, setInvoiceId] = useState("");
  const [paymentDate, setPaymentDate] = useState(toDateInputValue(new Date()));
  const [amount, setAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [status, setStatus] = useState<ClientPaymentStatusType>("COMPLETED");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");

  // Quick Add Ledger modal state
  const [showAddLedger, setShowAddLedger] = useState(false);
  const [newLedgerParentCode, setNewLedgerParentCode] = useState("4000");
  const [newLedgerType, setNewLedgerType] = useState("INCOME");
  const [newLedgerCode, setNewLedgerCode] = useState("");
  const [newLedgerName, setNewLedgerName] = useState("");
  const [newLedgerNameAr, setNewLedgerNameAr] = useState("");
  const [newLedgerDesc, setNewLedgerDesc] = useState("");
  const [savingLedger, setSavingLedger] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const [savedLedgerReceipt, setSavedLedgerReceipt] =
    useState<SavedLedgerReceipt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoadingData(true);
    try {
      if (!isOnline || !dbConnected) {
        const [cli, inv] = await Promise.all([
          offlineDb.getClients<ClientRecord>(),
          offlineDb.getInvoices<InvoiceOption>(),
        ]);
        setClients(cli);
        setInvoices(inv);
        return;
      }

      const [cliRes, invRes, coaRes, finRes] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/invoices"),
        fetch("/api/accounting/chart-of-accounts", { cache: "no-store" }),
        fetch("/api/finance/accounts", { cache: "no-store" }).catch(() => null),
      ]);
      const cliData = await cliRes.json().catch(() => ({}));
      const invData = await invRes.json().catch(() => ({}));
      const coaData = await coaRes.json().catch(() => ({}));
      const finData = finRes ? await finRes.json().catch(() => ({})) : {};

      if (cliRes.ok && Array.isArray(cliData.clients)) {
        setClients(cliData.clients);
        await offlineDb.setClients(cliData.clients);
      } else {
        setClients(await offlineDb.getClients<ClientRecord>());
      }

      if (invRes.ok && Array.isArray(invData.invoices)) {
        setInvoices(invData.invoices);
        await offlineDb.setInvoices(invData.invoices);
      } else {
        setInvoices(await offlineDb.getInvoices<InvoiceOption>());
      }

      if (coaRes.ok && Array.isArray(coaData.accounts)) {
        setAccounts(coaData.accounts);
      }
      if (coaRes.ok && coaData.clientLedgerLinks) {
        setClientLedgerLinks(coaData.clientLedgerLinks);
      }
      if (finRes && finRes.ok && Array.isArray(finData.accounts)) {
        setTreasuries(finData.accounts);
      }
    } catch {
      const [cli, inv] = await Promise.all([
        offlineDb.getClients<ClientRecord>(),
        offlineDb.getInvoices<InvoiceOption>(),
      ]);
      setClients(cli);
      setInvoices(inv);
    } finally {
      setLoadingData(false);
    }
  }, [isOnline, dbConnected]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // Reverse map: ChartAccount.id -> Client.id
  const accountToClientId = useMemo(() => {
    const rev: Record<string, string> = {};
    for (const [cId, accId] of Object.entries(clientLedgerLinks)) {
      rev[accId] = cId;
    }
    return rev;
  }, [clientLedgerLinks]);

  const clientsById = useMemo(() => {
    const map: Record<string, ClientRecord> = {};
    for (const c of clients) map[c.id] = c;
    return map;
  }, [clients]);

  const activePostingLedgers = useMemo(
    () => accounts.filter((a) => a.isActive && !a.isGroup),
    [accounts]
  );

  const groupAccounts = useMemo(
    () => accounts.filter((a) => a.isActive && a.isGroup),
    [accounts]
  );

  const defaultBankLedger = useMemo(
    () =>
      activePostingLedgers.find(
        (a) =>
          a.code === "1102" ||
          a.code.startsWith("1102") ||
          a.parentCode === "1102" ||
          /bank/i.test(a.name)
      ) ?? activePostingLedgers.find((a) => a.accountType === "ASSET"),
    [activePostingLedgers]
  );

  const defaultCashLedger = useMemo(
    () =>
      activePostingLedgers.find(
        (a) =>
          a.code === "1101" ||
          a.code.startsWith("1101") ||
          a.parentCode === "1101" ||
          /cash/i.test(a.name)
      ) ?? activePostingLedgers.find((a) => a.accountType === "ASSET"),
    [activePostingLedgers]
  );

  // Build Bank & Cash options combining TreasuryAccounts (multiple banks) + Bank/Cash ChartAccounts
  const bankChoices: DepositChoice[] = useMemo(() => {
    const list: DepositChoice[] = [];
    const linkedCoaIds = new Set<string>();

    for (const tr of treasuries.filter(
      (x) => x.isActive && x.type === "BANK_ACCOUNT"
    )) {
      const resolvedCoaId = tr.chartAccountId || defaultBankLedger?.id || "";
      if (tr.chartAccountId) linkedCoaIds.add(tr.chartAccountId);
      const displayName = isAr && tr.nameAr ? tr.nameAr : tr.name;
      const bankMeta = [tr.bankName, tr.accountNumber]
        .filter(Boolean)
        .join(" · ");
      list.push({
        key: `treasury:${tr.id}`,
        label: bankMeta
          ? `${displayName} — ${bankMeta} (${tr.accountCode})`
          : `${displayName} (${tr.accountCode})`,
        keywords: `${tr.name} ${tr.nameAr ?? ""} ${tr.bankName ?? ""} ${tr.accountNumber ?? ""} ${tr.accountCode}`,
        chartAccountId: resolvedCoaId,
        treasuryId: tr.id,
      });
    }

    for (const acc of activePostingLedgers) {
      if (linkedCoaIds.has(acc.id)) continue;
      if (
        acc.accountType === "ASSET" &&
        (acc.code.startsWith("1102") ||
          acc.parentCode === "1102" ||
          /bank/i.test(acc.name))
      ) {
        list.push({
          key: `coa:${acc.id}`,
          label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
          keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
          chartAccountId: acc.id,
          treasuryId: null,
        });
      }
    }
    return list;
  }, [treasuries, activePostingLedgers, defaultBankLedger, isAr]);

  const cashChoices: DepositChoice[] = useMemo(() => {
    const list: DepositChoice[] = [];
    const linkedCoaIds = new Set<string>();

    for (const tr of treasuries.filter(
      (x) => x.isActive && x.type !== "BANK_ACCOUNT"
    )) {
      const resolvedCoaId = tr.chartAccountId || defaultCashLedger?.id || "";
      if (tr.chartAccountId) linkedCoaIds.add(tr.chartAccountId);
      const displayName = isAr && tr.nameAr ? tr.nameAr : tr.name;
      list.push({
        key: `treasury:${tr.id}`,
        label: `${displayName} (${tr.accountCode})`,
        keywords: `${tr.name} ${tr.nameAr ?? ""} ${tr.accountCode}`,
        chartAccountId: resolvedCoaId,
        treasuryId: tr.id,
      });
    }

    for (const acc of activePostingLedgers) {
      if (linkedCoaIds.has(acc.id)) continue;
      if (
        acc.accountType === "ASSET" &&
        (acc.code.startsWith("1101") ||
          acc.parentCode === "1101" ||
          /cash|safe|treasury/i.test(acc.name))
      ) {
        list.push({
          key: `coa:${acc.id}`,
          label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
          keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
          chartAccountId: acc.id,
          treasuryId: null,
        });
      }
    }
    return list;
  }, [treasuries, activePostingLedgers, defaultCashLedger, isAr]);

  const activeDepositChoices = useMemo(() => {
    if (paymentMethod === "CASH") {
      return cashChoices.length > 0 ? cashChoices : bankChoices;
    }
    return bankChoices.length > 0 ? bankChoices : cashChoices;
  }, [paymentMethod, bankChoices, cashChoices]);

  // Keep selectedDepositKey synced with paymentMethod unless manually picked from the current list
  useEffect(() => {
    if (activeDepositChoices.length === 0) return;
    const stillValid = activeDepositChoices.some(
      (c) => c.key === selectedDepositKey
    );
    if (!depositManual || !stillValid) {
      setSelectedDepositKey(activeDepositChoices[0].key);
      setDepositManual(false);
    }
  }, [activeDepositChoices, selectedDepositKey, depositManual]);

  const selectedDeposit = useMemo(
    () =>
      activeDepositChoices.find((c) => c.key === selectedDepositKey) ??
      activeDepositChoices[0] ??
      null,
    [activeDepositChoices, selectedDepositKey]
  );

  const isClientAccount = useCallback(
    (acc: ChartAccountOption) =>
      Boolean(accountToClientId[acc.id]) || acc.parentCode === "1200",
    [accountToClientId]
  );

  const isSupplierOrExpenseAccount = useCallback(
    (acc: ChartAccountOption) =>
      acc.parentCode === "2100" ||
      acc.code.startsWith("210") ||
      acc.accountType === "EXPENSE",
    []
  );

  const filteredLedgers = useMemo(() => {
    return activePostingLedgers.filter((acc) => {
      if (ledgerFilter === "CLIENT") return isClientAccount(acc);
      if (ledgerFilter === "INCOME")
        return acc.accountType === "INCOME" || acc.accountType === "REVENUE";
      if (ledgerFilter === "CAPITAL_LIAB")
        return (
          (acc.accountType === "EQUITY" || acc.accountType === "LIABILITY") &&
          !isSupplierOrExpenseAccount(acc)
        );
      if (ledgerFilter === "SUPPLIER_EXP")
        return isSupplierOrExpenseAccount(acc);
      if (ledgerFilter === "OTHER")
        return (
          !isClientAccount(acc) &&
          acc.accountType !== "INCOME" &&
          acc.accountType !== "REVENUE" &&
          acc.accountType !== "EQUITY" &&
          acc.accountType !== "LIABILITY" &&
          acc.accountType !== "EXPENSE"
        );
      return true;
    });
  }, [
    activePostingLedgers,
    ledgerFilter,
    isClientAccount,
    isSupplierOrExpenseAccount,
  ]);

  const selectedLedger = useMemo(
    () => activePostingLedgers.find((a) => a.id === selectedLedgerId) ?? null,
    [activePostingLedgers, selectedLedgerId]
  );

  const usingOfflineClientFallback =
    activePostingLedgers.length === 0 && clients.length > 0;

  const linkedClientId = usingOfflineClientFallback
    ? selectedLedgerId
    : accountToClientId[selectedLedgerId] ?? "";

  const clientInvoices = useMemo(() => {
    if (linkedClientId) {
      return invoices.filter((inv) => inv.client.id === linkedClientId);
    }
    if (!selectedLedgerId) {
      return invoices;
    }
    return [];
  }, [invoices, linkedClientId, selectedLedgerId]);

  const suggestNextCode = useCallback(
    (parentCode: string, list: ChartAccountOption[]) => {
      const used = new Set(list.map((a) => a.code));
      const base = parentCode || "410";
      const children = list
        .filter((a) => a.parentCode === parentCode)
        .map((a) => a.code);
      if (children.length > 0) {
        const last = children[children.length - 1];
        const m = last.match(/^(.*?)(\d+)$/);
        if (m) {
          const prefix = m[1];
          const len = m[2].length;
          let seq = Number.parseInt(m[2], 10) + 1;
          while (seq < 99999) {
            const candidate = `${prefix}${String(seq).padStart(len, "0")}`;
            if (!used.has(candidate)) return candidate;
            seq += 1;
          }
        }
      }
      for (let i = 1; i < 1000; i += 1) {
        const candidate = `${base}-${String(i).padStart(3, "0")}`;
        if (!used.has(candidate)) return candidate;
      }
      return `${base}-${Date.now().toString(36).slice(-4)}`;
    },
    []
  );

  const openAddLedgerModal = () => {
    const defaultParent =
      ledgerFilter === "CLIENT"
        ? "1200"
        : ledgerFilter === "CAPITAL_LIAB"
          ? "3000"
          : ledgerFilter === "SUPPLIER_EXP"
            ? "5000"
            : ledgerFilter === "OTHER"
              ? "1100"
              : "4000";
    const matchedParent =
      groupAccounts.find((g) => g.code === defaultParent) ??
      groupAccounts[0] ??
      null;
    const pCode = matchedParent?.code ?? "";
    setNewLedgerParentCode(pCode);
    setNewLedgerType(matchedParent?.accountType ?? "INCOME");
    setNewLedgerCode(suggestNextCode(pCode, accounts));
    setNewLedgerName("");
    setNewLedgerNameAr("");
    setNewLedgerDesc("");
    setLedgerError(null);
    setShowAddLedger(true);
  };

  const handleParentGroupChange = (nextParent: string) => {
    setNewLedgerParentCode(nextParent);
    const parentAcc = groupAccounts.find((g) => g.code === nextParent);
    if (parentAcc) {
      setNewLedgerType(parentAcc.accountType);
    }
    setNewLedgerCode(suggestNextCode(nextParent, accounts));
  };

  const handleCreateLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerCode.trim() || !newLedgerName.trim()) {
      setLedgerError(
        isAr
          ? "رمز واسم حساب الأستاذ مطلوبان."
          : "Ledger code and name are required."
      );
      return;
    }
    setSavingLedger(true);
    setLedgerError(null);
    try {
      const res = await fetch("/api/accounting/chart-of-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newLedgerCode.trim(),
          name: newLedgerName.trim(),
          nameAr: showArabicFields ? newLedgerNameAr.trim() || null : null,
          accountType: newLedgerType,
          parentCode: newLedgerParentCode || null,
          accountLevel: "SUB",
          isActive: true,
          description: newLedgerDesc.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLedgerError(
          json.error ||
            (isAr ? "تعذر إنشاء حساب الأستاذ." : "Failed to create ledger.")
        );
        return;
      }

      const createdId = json.account?.id as string | undefined;
      await fetchData();
      setLedgerFilter("ALL");
      if (createdId) {
        setSelectedLedgerId(createdId);
      }
      setInvoiceId("");
      setShowAddLedger(false);
    } catch {
      setLedgerError(
        isAr ? "خطأ في الاتصال بالخادم." : "Network error creating ledger."
      );
    } finally {
      setSavingLedger(false);
    }
  };

  const handleLedgerChange = (nextId: string) => {
    setSelectedLedgerId(nextId);
    setInvoiceId("");
    setSavedLedgerReceipt(null);
  };

  const handleInvoiceChange = (nextInvId: string) => {
    setInvoiceId(nextInvId);
    const inv = invoices.find((i) => i.id === nextInvId);
    if (inv) {
      if (!selectedLedgerId) {
        const mappedAccId = usingOfflineClientFallback
          ? inv.client.id
          : clientLedgerLinks[inv.client.id];
        if (mappedAccId) setSelectedLedgerId(mappedAccId);
      }
      if (!referenceNo.trim()) {
        setReferenceNo(inv.invoiceNumber);
      }
      const balance = Math.max(
        0,
        Number(inv.total) - Number(inv.paidAmount ?? 0)
      );
      setAmount(String(balance > 0 ? balance : Number(inv.total) || 0));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedLedgerReceipt(null);

    if (!selectedLedgerId) {
      setError(
        isAr
          ? "يرجى اختيار حساب الأستاذ أو العميل."
          : "Please select a ledger or client account."
      );
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError(
        isAr
          ? "يجب أن يكون المبلغ أكبر من صفر."
          : "Amount must be greater than zero."
      );
      return;
    }

    const resolvedDepositChartId = selectedDeposit?.chartAccountId || "";

    // Path 1: Linked Client Receipt (records ClientPayment + optional Invoice Allocation + Receipt Journal Entry)
    if (linkedClientId) {
      const clientMutationId = makeMutationId();
      const bankNote = selectedDeposit ? `Bank/Cash: ${selectedDeposit.label}` : "";
      const combinedNotes = [notes.trim(), bankNote].filter(Boolean).join(" | ") || null;

      const payload = {
        clientMutationId,
        clientId: linkedClientId,
        invoiceId: invoiceId || null,
        depositAccountId: resolvedDepositChartId || null,
        paymentDate,
        currency: companyCurrency,
        amount: numAmount,
        paymentMethod,
        status,
        referenceNo: referenceNo.trim() || null,
        notes: combinedNotes,
      };

      const saveOfflineFallback = async () => {
        const tempId = `temp_pay_${Date.now()}`;
        const selected = clientsById[linkedClientId];
        const linkedInv = invoices.find((i) => i.id === invoiceId) ?? null;
        const offlineNumber = `OFF-PAY-${String(Date.now()).slice(-5)}`;

        const offlineRecord = {
          id: tempId,
          paymentNumber: offlineNumber,
          status,
          paymentMethod,
          paymentDate: new Date(paymentDate).toISOString(),
          currency: companyCurrency,
          amount: numAmount,
          referenceNo: payload.referenceNo,
          notes: payload.notes,
          invoice: linkedInv
            ? { id: linkedInv.id, invoiceNumber: linkedInv.invoiceNumber }
            : null,
          client: selected ?? {
            id: linkedClientId,
            clientCode: "OFFLINE",
            type: "BUSINESS",
            name: "Offline Client",
            nameAr: null,
            nationalId: null,
            vatNumber: null,
            crNumber: null,
            address: null,
            city: null,
            country: "SA",
            email: null,
            phone: null,
          },
        };

        await offlineDb.putClientPayment(offlineRecord);
        await enqueueMutation({
          clientMutationId,
          type: "CREATE_CLIENT_PAYMENT",
          endpoint: "/api/client-payments",
          method: "POST",
          tempId,
          payload,
          label: `${t.clientPayments.newPayment}: ${offlineNumber}`,
        });

        router.push(`/sales/client-payments/${tempId}`);
        router.refresh();
      };

      setSubmitting(true);
      try {
        if (
          !isOnline ||
          !dbConnected ||
          linkedClientId.startsWith("temp_") ||
          invoiceId.startsWith("temp_")
        ) {
          await saveOfflineFallback();
          return;
        }

        const res = await fetch("/api/client-payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 503) {
            await saveOfflineFallback();
            return;
          }
          setError(data.error || "Failed to record receipt.");
          return;
        }

        await offlineDb.putClientPayment(data.clientPayment);
        router.push(`/sales/client-payments/${data.clientPayment.id}`);
        router.refresh();
      } catch {
        await saveOfflineFallback();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Path 2: General Ledger Receipt (any Chart of Accounts ledger -> Selected Bank/Cash Receipt Journal Entry)
    if (!isOnline || !dbConnected) {
      setError(
        isAr
          ? "يتطلب تسجيل سند قبض حساب الأستاذ اتصالاً بالإنترنت."
          : "Recording a general ledger receipt requires an online connection."
      );
      return;
    }

    if (!resolvedDepositChartId) {
      setError(
        isAr
          ? "يرجى اختيار البنك أو حساب النقدية."
          : "Please select a Bank / Cash account."
      );
      return;
    }

    if (resolvedDepositChartId === selectedLedgerId) {
      setError(
        isAr
          ? "لا يمكن أن يكون حساب المستلم منه وحساب البنك/النقدية نفس الحساب."
          : "Received From Ledger and Bank / Cash account cannot be the same."
      );
      return;
    }

    setSubmitting(true);
    try {
      const ledgerLabel = selectedLedger
        ? `${selectedLedger.code} ${selectedLedger.name}`
        : "Ledger Account";
      const depositLabel = selectedDeposit?.label ?? "Bank / Cash";
      const desc = notes.trim()
        ? `Receipt from ${ledgerLabel} — ${notes.trim()}`
        : `Receipt from ${ledgerLabel} into ${depositLabel}`;

      const res = await fetch("/api/accounting/journal-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate: paymentDate,
          currency: companyCurrency,
          referenceNo: referenceNo.trim() || null,
          sourceType: "RECEIPT",
          description: desc,
          status: status === "COMPLETED" ? "POSTED" : "DRAFT",
          notes: `Method: ${paymentMethod === "BANK_TRANSFER" ? "Bank" : paymentMethod} (${depositLabel})${notes.trim() ? ` | ${notes.trim()}` : ""}`,
          lines: [
            {
              accountId: resolvedDepositChartId,
              description: `Receipt into ${depositLabel}`,
              debit: numAmount,
              credit: 0,
            },
            {
              accountId: selectedLedgerId,
              description: `Received from ${ledgerLabel}`,
              debit: 0,
              credit: numAmount,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record ledger receipt.");
        return;
      }

      setSavedLedgerReceipt({
        id: data.entry.id,
        entryNumber: data.entry.entryNumber,
        ledgerId: selectedLedgerId,
        ledgerCode: selectedLedger?.code ?? "",
        ledgerName: selectedLedger?.name ?? "",
        depositLabel,
        amount: numAmount,
        currency: companyCurrency,
        entryDate: paymentDate,
      });
      setAmount("0");
      setReferenceNo("");
      setNotes("");
    } catch {
      setError(
        isAr
          ? "حدث خطأ أثناء حفظ سند القبض."
          : "Network error while saving ledger receipt."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNextReceipt = () => {
    setSavedLedgerReceipt(null);
    setSelectedLedgerId("");
    setInvoiceId("");
    setAmount("0");
    setReferenceNo("");
    setNotes("");
    setError(null);
  };

  const methodOptions = Object.entries(t.paymentMethods).map(([key, label]) => ({
    value: key,
    label:
      key === "BANK_TRANSFER"
        ? isAr
          ? "بنك"
          : "Bank"
        : label,
  }));

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isAr ? "تسجيل سند قبض" : "Record Receipt Voucher"}
            </h1>
            <p className="mt-1 text-base text-slate-600">
              {isAr
                ? "تسجيل مقبوضات من عميل أو أي حساب أستاذ عام."
                : "Log a receipt from any Ledger account or Client."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push("/sales/client-payments")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {savedLedgerReceipt && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div className="space-y-1 text-sm">
                  <p className="font-bold">
                    {isAr
                      ? `تم تسجيل سند القبض ${savedLedgerReceipt.entryNumber} بنجاح`
                      : `Receipt Voucher ${savedLedgerReceipt.entryNumber} recorded`}
                  </p>
                  <p className="text-xs text-emerald-900">
                    <span className="font-mono font-semibold">
                      {savedLedgerReceipt.currency}{" "}
                      {savedLedgerReceipt.amount.toFixed(2)}
                    </span>{" "}
                    · Dr{" "}
                    <span className="font-medium">
                      {savedLedgerReceipt.depositLabel}
                    </span>{" "}
                    → Cr{" "}
                    <span className="font-medium">
                      {savedLedgerReceipt.ledgerCode}{" "}
                      {savedLedgerReceipt.ledgerName}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/accounting/ledger?accountId=${savedLedgerReceipt.ledgerId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>
                    {isAr ? "عرض كشف الحساب" : "View Account Statement"}
                  </span>
                </Link>
                <Link
                  href={`/accounting/journal-entries/${savedLedgerReceipt.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{isAr ? "عرض القيد" : "View Voucher"}</span>
                </Link>
                <button
                  type="button"
                  onClick={resetForNextReceipt}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? "سند قبض جديد" : "Another Receipt"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Ledger / Client Selection */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-slate-700">
                  {isAr
                    ? "حساب الأستاذ / العميل"
                    : "Ledger / Client Account"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!usingOfflineClientFallback && (
                    <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                      {(
                        [
                          { id: "ALL", en: "All", ar: "الكل" },
                          { id: "CLIENT", en: "Client", ar: "عميل" },
                          { id: "INCOME", en: "Income", ar: "إيراد" },
                          { id: "CAPITAL_LIAB", en: "Capital / Liab", ar: "رأسمال/التزام" },
                          { id: "SUPPLIER_EXP", en: "Supplier / Exp", ar: "مورد/مصروف" },
                          { id: "OTHER", en: "Other", ar: "أخرى" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLedgerFilter(tab.id)}
                          className={`rounded-md px-2 py-1 transition ${
                            ledgerFilter === tab.id
                              ? "bg-slate-900 text-white"
                              : "text-slate-700 hover:text-slate-900"
                          }`}
                        >
                          {isAr ? tab.ar : tab.en}
                        </button>
                      ))}
                    </div>
                  )}
                  {isOnline && dbConnected && (
                    <button
                      type="button"
                      onClick={openAddLedgerModal}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>{isAr ? "+ إضافة حساب أستاذ" : "+ Add Ledger"}</span>
                    </button>
                  )}
                </div>
              </div>

              {usingOfflineClientFallback ? (
                <SearchableSelect
                  value={selectedLedgerId}
                  onChange={(val) => handleLedgerChange(val)}
                  disabled={loadingData}
                  placeholder={
                    isAr
                      ? "اختر العميل (وضع عدم الاتصال)..."
                      : "Select client (offline mode)..."
                  }
                  options={clients.map((c) => ({
                    value: c.id,
                    label: `${c.clientCode} — ${isAr && c.nameAr ? c.nameAr : c.name}`,
                    keywords: `${c.name} ${c.nameAr ?? ""} ${c.clientCode}`,
                  }))}
                  className="py-2 text-base"
                />
              ) : (
                <SearchableSelect
                  value={selectedLedgerId}
                  onChange={(val) => handleLedgerChange(val)}
                  disabled={loadingData}
                  placeholder={
                    isAr
                      ? "ابحث باسم أو رمز حساب الأستاذ / العميل..."
                      : "Search any ledger or client account..."
                  }
                  options={filteredLedgers.map((acc) => {
                    const clientTag = isClientAccount(acc)
                      ? isAr
                        ? "عميل"
                        : "Client"
                      : acc.accountType;
                    return {
                      value: acc.id,
                      label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name} (${clientTag})`,
                      keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""} ${acc.accountType} ${clientTag}`,
                    };
                  })}
                  className="py-2 text-base"
                />
              )}
            </div>

            {/* Invoice # (Optional) */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                {isAr ? "رقم الفاتورة (اختياري)" : "Invoice # (Optional)"}
              </label>
              <SearchableSelect
                value={invoiceId}
                onChange={(val) => handleInvoiceChange(val)}
                disabled={
                  loadingData || Boolean(selectedLedgerId && !linkedClientId)
                }
                placeholder={
                  selectedLedgerId && !linkedClientId
                    ? isAr
                      ? "اختياري (لفواتير العملاء فقط)"
                      : "Optional (Client receipts only)"
                    : t.clientPayments.selectInvoice
                }
                options={clientInvoices.map((inv) => {
                  const due = Math.max(
                    0,
                    Number(inv.total) - Number(inv.paidAmount ?? 0)
                  );
                  return {
                    value: inv.id,
                    label: `${inv.invoiceNumber} — ${companyCurrency} ${due.toFixed(2)} due`,
                    keywords: inv.invoiceNumber,
                  };
                })}
                className="py-2 text-base"
              />
            </div>

            {/* Date */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "التاريخ" : "Date"}
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Amount (automatically uses company default currency, no Currency dropdown) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "المبلغ" : "Amount"}{" "}
                <span className="text-rose-500">*</span>
                <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                  {companyCurrency}
                </span>
              </label>
              <AmountInput
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
              />
            </div>

            {/* Payment Method (Bank instead of Bank Transfer) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.clientPayments.paymentMethod}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value);
                  setDepositManual(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {methodOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Banks / Cash Account Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-sm font-medium text-slate-700">
                  {paymentMethod === "CASH"
                    ? isAr
                      ? "الصندوق / الخزينة"
                      : "Cash Account"
                    : isAr
                      ? "البنك (اختر البنك)"
                      : "Bank (Select Bank)"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <Link
                  href="/finance/accounts"
                  className="text-xs font-medium text-[#2b58c8] hover:underline"
                >
                  {isAr ? "إدارة البنوك" : "Manage Banks"}
                </Link>
              </div>
              <SearchableSelect
                value={selectedDeposit?.key ?? ""}
                onChange={(val) => {
                  setDepositManual(true);
                  setSelectedDepositKey(val);
                }}
                disabled={loadingData || activeDepositChoices.length === 0}
                placeholder={
                  paymentMethod === "CASH"
                    ? isAr
                      ? "اختر حساب النقدية..."
                      : "Select cash account..."
                    : isAr
                      ? "اختر البنك من القائمة..."
                      : "Select bank from list..."
                }
                options={activeDepositChoices.map((c) => ({
                  value: c.key,
                  label: c.label,
                  keywords: c.keywords,
                }))}
                className="py-2 text-sm"
              />
            </div>

            {/* Reference # */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.clientPayments.referenceNo}
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder={
                  isAr
                    ? "رقم المرجع / الشيك / التحويل..."
                    : "Cheque #, Transfer Ref, or Receipt Ref..."
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            {/* Status */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.invoices.status}
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as ClientPaymentStatusType)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="COMPLETED">
                  {t.clientPayments.statuses.COMPLETED}
                </option>
                <option value="PENDING">
                  {t.clientPayments.statuses.PENDING}
                </option>
                {linkedClientId && (
                  <option value="FAILED">
                    {t.clientPayments.statuses.FAILED}
                  </option>
                )}
              </select>
            </div>

            {/* Notes */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "ملاحظات / البيان" : "Notes"}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isAr ? "تفاصيل إضافية..." : "Optional narration or notes..."
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <div className="text-xs text-slate-500">
              {selectedLedger && selectedDeposit && (
                <span>
                  <span className="font-semibold text-slate-700">
                    {isAr ? "القيد:" : "Posting:"}
                  </span>{" "}
                  Dr {selectedDeposit.label} → Cr {selectedLedger.code}{" "}
                  {selectedLedger.name}
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>
                {submitting
                  ? t.common.saving
                  : isAr
                    ? "حفظ سند القبض"
                    : "Save Receipt"}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Quick Add Ledger Modal */}
      {showAddLedger && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateLedger}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr ? "إضافة حساب أستاذ جديد" : "Add New Ledger"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr
                    ? "يتم إضافته في دليل الحسابات (وإذا كان تحت الذمم المدينة يُنشأ له عميل مرتبط تلقائياً)."
                    : "Creates a ledger in Chart of Accounts (selecting Accounts Receivable also links a Client automatically)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddLedger(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {ledgerError && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {ledgerError}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "تحت المجموعة (الحساب الرئيسي)" : "Under Parent Group"}
                </label>
                <SearchableSelect
                  value={newLedgerParentCode}
                  onChange={(val) => handleParentGroupChange(val)}
                  placeholder={isAr ? "اختر المجموعة..." : "Select parent group..."}
                  options={groupAccounts.map((g) => ({
                    value: g.code,
                    label: `${g.code} — ${isAr && g.nameAr ? g.nameAr : g.name} (${g.accountType})`,
                    keywords: `${g.code} ${g.name} ${g.nameAr ?? ""} ${g.accountType}`,
                  }))}
                  className="py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رمز الحساب *" : "Ledger Code *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={newLedgerCode}
                    onChange={(e) => setNewLedgerCode(e.target.value)}
                    placeholder="e.g. 4105"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "تصنيف الحساب *" : "Account Type *"}
                  </label>
                  <select
                    value={newLedgerType}
                    onChange={(e) => setNewLedgerType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم حساب الأستاذ *" : "Ledger Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={newLedgerName}
                  onChange={(e) => setNewLedgerName(e.target.value)}
                  placeholder="e.g. Rental Income / Owner Capital / Client Name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {showArabicFields && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    الاسم بالعربية (اختياري)
                  </label>
                  <input
                    type="text"
                    value={newLedgerNameAr}
                    onChange={(e) => setNewLedgerNameAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوصف (اختياري)" : "Description (Optional)"}
                </label>
                <input
                  type="text"
                  value={newLedgerDesc}
                  onChange={(e) => setNewLedgerDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowAddLedger(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingLedger}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>
                  {savingLedger
                    ? isAr
                      ? "جاري الحفظ..."
                      : "Creating..."
                    : isAr
                      ? "حفظ واختيار الحساب"
                      : "Save & Select Ledger"}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
