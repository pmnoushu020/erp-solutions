"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  Wallet,
  PlayCircle,
  Banknote,
  ReceiptText,
  Landmark,
  Plus,
  Loader2,
  Printer,
  CheckCircle2,
  XCircle,
  Trash2,
  Pencil,
  X,
  ExternalLink,
  Search,
  Download,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatDepartmentWithCode } from "@/lib/employees";
import { getCountryFormMeta } from "@/lib/countries";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import {
  BANK_COUNTRIES,
  computePayProfileTotals,
  getRoutingCodeMeta,
  type BeneficiaryRecord,
  type EmployeeClaimRecord,
  type EmployeePaymentRecord,
  type EmployeePaymentType,
  type EmployeePayProfile,
  type HrPayrollState,
  type PayRunRecord,
} from "@/lib/hr-payroll";

export type HrPayrollSection =
  | "employees"
  | "payroll"
  | "pay-runs"
  | "payments"
  | "claims"
  | "beneficiaries";

interface EmployeeSummary {
  id: string;
  employeeCode: string;
  fullName: string;
  fullNameAr: string | null;
  jobTitle: string | null;
  department: string | null;
  branch: string | null;
  employmentType: string;
  status: string;
  salary: number;
  currency: string;
  nationalId: string | null;
  email: string | null;
  bankName: string | null;
  bankAccountHolder: string | null;
  bankAccountNumber: string | null;
  bankIban: string | null;
  bankSwiftCode: string | null;
  bankCountry?: string;
  bankBranchName?: string;
  routingCode?: string;
  phone: string | null;
  mobile: string | null;
  defaultTreasuryId: string | null;
}

interface TreasuryOption {
  id: string;
  name: string;
  nameAr: string | null;
  type: string;
  currency: string;
  currentBalance: number;
}

interface CostCenterOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

const SECTION_TABS: Array<{
  key: HrPayrollSection;
  href: string;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "employees", href: "/hr-payroll/employees", labelEn: "Employees", labelAr: "الموظفون", icon: Users },
  { key: "payroll", href: "/hr-payroll/payroll", labelEn: "Payroll", labelAr: "الرواتب وكشوف المرتبات", icon: Wallet },
  { key: "pay-runs", href: "/hr-payroll/pay-runs", labelEn: "Pay runs", labelAr: "مسيرات الرواتب", icon: PlayCircle },
  { key: "payments", href: "/hr-payroll/payments", labelEn: "Employee payments", labelAr: "مدفوعات الموظفين", icon: Banknote },
  { key: "claims", href: "/hr-payroll/claims", labelEn: "Employee claims", labelAr: "مطالبات الموظفين", icon: ReceiptText },
  { key: "beneficiaries", href: "/hr-payroll/beneficiaries", labelEn: "Beneficiaries", labelAr: "المستفيدون", icon: Landmark },
];

export function HrPayrollWorkspace({
  activeSection,
}: {
  activeSection: HrPayrollSection;
}) {
  const { locale } = useLanguage();
  const { arabicEnabled, countryProfile } = useWorkspace();
  const orgMeta = getCountryFormMeta(countryProfile.code);
  const isAr = locale === "ar";

  const [state, setState] = useState<HrPayrollState>({
    payProfiles: {},
    payRuns: [],
    payments: [],
    claims: [],
    beneficiaries: [],
    staffBankExtras: {},
  });
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [departmentCodes, setDepartmentCodes] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState("SAR");
  const [orgName, setOrgName] = useState("ERP Solutions");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  // Salary Profile Modal & Payslip Print Modal
  const [editingProfileEmp, setEditingProfileEmp] = useState<EmployeeSummary | null>(null);
  const [profForm, setProfForm] = useState<EmployeePayProfile | null>(null);
  const [payslipEmp, setPayslipEmp] = useState<EmployeeSummary | null>(null);

  // Pay Run Modal & Detail Drawer
  const [showPayRunModal, setShowPayRunModal] = useState(false);
  const [prMonth, setPrMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [prTitle, setPrTitle] = useState("");
  const [prPayDate, setPrPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [prNotes, setPrNotes] = useState("");
  const [prAdjustments, setPrAdjustments] = useState<
    Record<string, { overtime: string; extraDeduction: string }>
  >({});
  const [viewPayRun, setViewPayRun] = useState<PayRunRecord | null>(null);

  // Employee Payment Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payEmpId, setPayEmpId] = useState("");
  const [payBenId, setPayBenId] = useState("");
  const [payRunId, setPayRunId] = useState("");
  const [payClaimId, setPayClaimId] = useState("");
  const [payTreasuryId, setPayTreasuryId] = useState("");
  const [payCostCenterId, setPayCostCenterId] = useState("");
  const [payType, setPayType] = useState<EmployeePaymentType>("SALARY");
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState<"BANK_TRANSFER" | "CASH" | "CHEQUE">("BANK_TRANSFER");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");

  // Claim Modal
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [clEmpId, setClEmpId] = useState("");
  const [clCategory, setClCategory] = useState("Travel");
  const [clAmount, setClAmount] = useState("");
  const [clDate, setClDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [clCostCenterId, setClCostCenterId] = useState("");
  const [clDesc, setClDesc] = useState("");
  const [clReceiptRef, setClReceiptRef] = useState("");

  // Beneficiary Modal
  const [showBenModal, setShowBenModal] = useState(false);
  const [editingBenId, setEditingBenId] = useState<string | null>(null);
  const [benEmpId, setBenEmpId] = useState("");
  const [benName, setBenName] = useState("");
  const [benNameAr, setBenNameAr] = useState("");
  const [benRel, setBenRel] = useState("Self");
  const [benCountry, setBenCountry] = useState("SA");
  const [benCurrency, setBenCurrency] = useState("SAR");
  const [benBank, setBenBank] = useState("");
  const [benBranch, setBenBranch] = useState("");
  const [benBankAddr, setBenBankAddr] = useState("");
  const [benHolder, setBenHolder] = useState("");
  const [benAccNo, setBenAccNo] = useState("");
  const [benIban, setBenIban] = useState("");
  const [benSwift, setBenSwift] = useState("");
  const [benRouting, setBenRouting] = useState("");
  const [benNationalId, setBenNationalId] = useState("");
  const [benEmail, setBenEmail] = useState("");
  const [benPhone, setBenPhone] = useState("");
  const [benNotes, setBenNotes] = useState("");
  const [benDefault, setBenDefault] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load HR & Payroll.");
        return;
      }
      setState(data.state);
      setEmployees(Array.isArray(data.employees) ? data.employees : []);
      setTreasuries(Array.isArray(data.treasuries) ? data.treasuries : []);
      setCostCenters(Array.isArray(data.costCenters) ? data.costCenters : []);
      if (data.departmentCodes && typeof data.departmentCodes === "object") {
        setDepartmentCodes(data.departmentCodes);
      }
      if (data.currency) setCurrency(data.currency);
      if (data.workspaceName) setOrgName(data.workspaceName);
    } catch {
      setError("Network error while loading HR & Payroll.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const empMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );
  const treasuryMap = useMemo(
    () => new Map(treasuries.map((t) => [t.id, t])),
    [treasuries]
  );

  const fmt = (n: number) =>
    `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;

  const kpis = useMemo(() => {
    const activeEmps = employees.filter((e) => e.status === "ACTIVE");
    const monthlyPayrollNet = activeEmps.reduce((s, e) => {
      const prof = state.payProfiles[e.id];
      return s + (prof ? computePayProfileTotals(prof).netSalary : Number(e.salary));
    }, 0);
    const pendingClaims = state.claims
      .filter((c) => c.status === "PENDING" || c.status === "APPROVED")
      .reduce((s, c) => s + c.amount, 0);
    const paidTotal = state.payments.reduce((s, p) => s + p.amount, 0);
    return {
      activeStaff: activeEmps.length,
      monthlyPayrollNet,
      payRunsCount: state.payRuns.length,
      paidTotal,
      pendingClaims,
      beneficiariesCount: state.beneficiaries.filter((b) => b.isActive).length,
    };
  }, [employees, state]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) =>
      [e.employeeCode, e.fullName, e.fullNameAr ?? "", e.department ?? "", e.jobTitle ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [employees, search]);

  const openEditProfile = (emp: EmployeeSummary) => {
    const existing = state.payProfiles[emp.id] ?? {
      employeeId: emp.id,
      basicSalary: emp.salary,
      housingAllowance: 0,
      transportAllowance: 0,
      otherAllowance: 0,
      gosiDeductionPct: 0,
      otherDeduction: 0,
      paymentMethod: "BANK_TRANSFER" as const,
      costCenterId: null,
      notes: "",
    };
    setEditingProfileEmp(emp);
    setProfForm({ ...existing });
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profForm) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: "pay-profile", ...profForm }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to save salary structure.");
        return;
      }
      setEditingProfileEmp(null);
      setProfForm(null);
      await loadData();
      flash(isAr ? "تم حفظ هيكل الراتب" : "Salary structure saved.");
    } finally {
      setSaving(false);
    }
  };

  const openCreatePayRun = () => {
    const m = new Date().toISOString().slice(0, 7);
    setPrMonth(m);
    setPrTitle(`Payroll ${m}`);
    setPrPayDate(new Date().toISOString().slice(0, 10));
    setPrNotes("");
    setPrAdjustments({});
    setShowPayRunModal(true);
  };

  const createPayRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const adjustments = Object.entries(prAdjustments).map(([employeeId, v]) => ({
        employeeId,
        overtime: Number(v.overtime) || 0,
        extraDeduction: Number(v.extraDeduction) || 0,
      }));
      const res = await fetch("/api/hr-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: "pay-run",
          month: prMonth,
          title: prTitle || `Payroll ${prMonth}`,
          payDate: prPayDate,
          notes: prNotes,
          adjustments,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to create pay run.");
        return;
      }
      setShowPayRunModal(false);
      await loadData();
      flash(isAr ? "تم إنشاء مسير الرواتب" : "Pay run created.");
    } finally {
      setSaving(false);
    }
  };

  const updatePayRunStatus = async (id: string, status: PayRunRecord["status"]) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: "pay-run", id, status }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to update pay run.");
        return;
      }
      await loadData();
      if (viewPayRun?.id === id && d.payRun) setViewPayRun(d.payRun);
      flash(
        status === "APPROVED"
          ? isAr
            ? "تم اعتماد المسير وترحيل القيد المحاسبي"
            : "Pay run approved and journal entry posted."
          : isAr
            ? "تم تحديث الحالة"
            : "Pay run status updated."
      );
    } finally {
      setSaving(false);
    }
  };

  const openPaymentModal = (preset?: {
    employeeId?: string;
    amount?: number;
    paymentType?: EmployeePaymentType;
    payRunId?: string;
    claimId?: string;
  }) => {
    const defaultEmp = preset?.employeeId || employees[0]?.id || "";
    const emp = empMap.get(defaultEmp);
    const prof = defaultEmp ? state.payProfiles[defaultEmp] : undefined;
    const net = prof ? computePayProfileTotals(prof).netSalary : emp?.salary || 0;
    const defBen = state.beneficiaries.find(
      (b) => b.employeeId === defaultEmp && b.isDefault && b.isActive
    );

    setPayEmpId(defaultEmp);
    setPayBenId(defBen?.id || "");
    setPayRunId(preset?.payRunId || "");
    setPayClaimId(preset?.claimId || "");
    setPayTreasuryId(emp?.defaultTreasuryId || treasuries[0]?.id || "");
    setPayCostCenterId(prof?.costCenterId || "");
    setPayType(preset?.paymentType || "SALARY");
    setPayAmount(String(preset?.amount ?? net));
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayMethod(prof?.paymentMethod || "BANK_TRANSFER");
    setPayRef("");
    setPayNotes("");
    setShowPaymentModal(true);
  };

  const savePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: "payment",
          employeeId: payEmpId,
          beneficiaryId: payBenId || null,
          payRunId: payRunId || null,
          claimId: payClaimId || null,
          treasuryAccountId: payTreasuryId || null,
          costCenterId: payCostCenterId || null,
          paymentType: payType,
          amount: Number(payAmount) || 0,
          paymentDate: payDate,
          paymentMethod: payMethod,
          referenceNo: payRef,
          notes: payNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to record payment.");
        return;
      }
      setShowPaymentModal(false);
      await loadData();
      flash(isAr ? "تم تسجيل الدفعة وتحديث الخزينة" : "Employee payment recorded.");
    } finally {
      setSaving(false);
    }
  };

  const saveClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: "claim",
          employeeId: clEmpId || employees[0]?.id,
          category: clCategory,
          amount: Number(clAmount) || 0,
          claimDate: clDate,
          costCenterId: clCostCenterId || null,
          description: clDesc,
          receiptRef: clReceiptRef,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to save claim.");
        return;
      }
      setShowClaimModal(false);
      setClDesc("");
      setClAmount("");
      setClReceiptRef("");
      await loadData();
      flash(isAr ? "تم حفظ المطالبة" : "Employee claim submitted.");
    } finally {
      setSaving(false);
    }
  };

  const updateClaimStatus = async (id: string, status: EmployeeClaimRecord["status"]) => {
    setSaving(true);
    try {
      await fetch("/api/hr-payroll", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: "claim", id, status }),
      });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const openBenModal = (b?: BeneficiaryRecord) => {
    if (b) {
      setEditingBenId(b.id);
      setBenEmpId(b.employeeId);
      setBenName(b.name);
      setBenNameAr(b.nameAr);
      setBenRel(b.relationship);
      setBenCountry(b.bankCountry || countryProfile.code || "SA");
      setBenCurrency(b.payoutCurrency || currency);
      setBenBank(b.bankName);
      setBenBranch(b.bankBranchName || "");
      setBenBankAddr(b.bankAddress || "");
      setBenHolder(b.accountHolder);
      setBenAccNo(b.accountNumber);
      setBenIban(b.iban);
      setBenSwift(b.swiftCode);
      setBenRouting(b.routingCode || "");
      setBenNationalId(b.nationalId || "");
      setBenEmail(b.email || "");
      setBenPhone(b.phone);
      setBenNotes(b.notes || "");
      setBenDefault(b.isDefault);
    } else {
      const empId = employees[0]?.id || "";
      setEditingBenId(null);
      setBenEmpId(empId);
      setBenName("");
      setBenNameAr("");
      setBenRel("Self");
      setBenCountry(countryProfile.code || "SA");
      setBenCurrency(currency || countryProfile.currency || "USD");
      setBenBank("");
      setBenBranch("");
      setBenBankAddr("");
      setBenHolder("");
      setBenAccNo("");
      setBenIban("");
      setBenSwift("");
      setBenRouting("");
      setBenNationalId("");
      setBenEmail("");
      setBenPhone("");
      setBenNotes("");
      setBenDefault(true);
    }
    setShowBenModal(true);
  };

  const copyBankFromEmployee = () => {
    const emp = empMap.get(benEmpId);
    if (!emp) return;
    setBenName(emp.fullName);
    setBenNameAr(emp.fullNameAr || "");
    setBenCountry(emp.bankCountry || "SA");
    setBenCurrency(emp.currency || currency || "SAR");
    setBenHolder(emp.bankAccountHolder || emp.fullName);
    setBenBank(emp.bankName || "");
    setBenBranch(emp.bankBranchName || "");
    setBenAccNo(emp.bankAccountNumber || "");
    setBenIban(emp.bankIban || "");
    setBenSwift(emp.bankSwiftCode || "");
    setBenRouting(emp.routingCode || "");
    setBenNationalId(emp.nationalId || "");
    setBenEmail(emp.email || "");
    setBenPhone(emp.mobile || emp.phone || "");
  };

  const saveBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/hr-payroll", {
        method: editingBenId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: "beneficiary",
          ...(editingBenId ? { id: editingBenId } : {}),
          employeeId: benEmpId,
          name: benName,
          nameAr: benNameAr,
          relationship: benRel,
          bankCountry: benCountry,
          payoutCurrency: benCurrency,
          bankName: benBank,
          bankBranchName: benBranch,
          bankAddress: benBankAddr,
          accountHolder: benHolder || benName,
          accountNumber: benAccNo,
          iban: benIban,
          swiftCode: benSwift,
          routingCode: benRouting,
          nationalId: benNationalId,
          email: benEmail,
          phone: benPhone,
          notes: benNotes,
          isDefault: benDefault,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Failed to save beneficiary.");
        return;
      }
      setShowBenModal(false);
      await loadData();
      flash(isAr ? "تم حفظ المستفيد" : "Beneficiary saved.");
    } finally {
      setSaving(false);
    }
  };

  const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [
      headers.map(esc).join(","),
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPayRunBankBatch = (pr: PayRunRecord) => {
    const headers = [
      "Pay Run #",
      "Pay Date",
      "Employee Code",
      "Employee Name",
      "Beneficiary Name",
      "Account Holder",
      "Bank Country",
      "Currency",
      "Bank Name",
      "Branch Name",
      "Account Number",
      "IBAN",
      "SWIFT / BIC",
      "IFSC / Routing / Sort Code",
      "National ID",
      "Net Payable",
    ];
    const rows = pr.items.map((it) => {
      const emp = empMap.get(it.employeeId);
      const ben =
        state.beneficiaries.find(
          (b) => b.employeeId === it.employeeId && b.isDefault && b.isActive
        ) ||
        state.beneficiaries.find((b) => b.employeeId === it.employeeId && b.isActive);
      const remaining = Math.max(0, it.netPay - it.paidAmount);
      return [
        pr.runNumber,
        pr.payDate,
        it.employeeCode,
        it.fullName,
        ben?.name || it.fullName,
        ben?.accountHolder || emp?.bankAccountHolder || it.fullName,
        ben?.bankCountry || emp?.bankCountry || "SA",
        ben?.payoutCurrency || emp?.currency || currency,
        ben?.bankName || emp?.bankName || "",
        ben?.bankBranchName || emp?.bankBranchName || "",
        ben?.accountNumber || emp?.bankAccountNumber || "",
        ben?.iban || emp?.bankIban || "",
        ben?.swiftCode || emp?.bankSwiftCode || "",
        ben?.routingCode || emp?.routingCode || "",
        ben?.nationalId || emp?.nationalId || "",
        (remaining > 0 ? remaining : it.netPay).toFixed(2),
      ];
    });
    downloadCsv(`bank-batch-${pr.runNumber}.csv`, headers, rows);
  };

  const exportBeneficiariesCsv = () => {
    const headers = [
      "Employee Code",
      "Employee Name",
      "Beneficiary Name",
      "Relationship",
      "Country",
      "Currency",
      "Bank Name",
      "Branch Name",
      "Account Holder",
      "Account Number",
      "IBAN",
      "SWIFT / BIC",
      "IFSC / Routing / Sort Code",
      "National ID",
      "Email",
      "Phone",
      "Default",
    ];
    const rows = state.beneficiaries.map((b) => {
      const emp = empMap.get(b.employeeId);
      return [
        emp?.employeeCode || "",
        emp?.fullName || "",
        b.name,
        b.relationship,
        b.bankCountry,
        b.payoutCurrency,
        b.bankName,
        b.bankBranchName,
        b.accountHolder,
        b.accountNumber,
        b.iban,
        b.swiftCode,
        b.routingCode,
        b.nationalId,
        b.email,
        b.phone,
        b.isDefault ? "YES" : "NO",
      ];
    });
    downloadCsv("beneficiaries-bank-list.csv", headers, rows);
  };

  const deleteResource = async (
    resource: "pay-run" | "payment" | "claim" | "beneficiary",
    id: string
  ) => {
    if (!window.confirm(isAr ? "تأكيد الحذف؟" : "Delete this record?")) return;
    await fetch(
      `/api/hr-payroll?resource=${encodeURIComponent(resource)}&id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    await loadData();
  };

  const statusBadge = (s: string) => {
    if (s === "PAID" || s === "APPROVED" || s === "COMPLETED") {
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (s === "REJECTED" || s === "VOID") {
      return "bg-rose-50 text-rose-700 border-rose-200";
    }
    return "bg-amber-50 text-amber-800 border-amber-200";
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {isAr ? "الموارد البشرية والرواتب" : "HR & Payroll"}
            </h1>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              {isAr ? "وحدة بريميوم" : "Premium SaaS"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {isAr
              ? "إدارة هياكل الرواتب، مسيرات الرواتب الشهرية، المدفوعات، المطالبات والمستفيدين."
              : "Manage employee salary structures, monthly pay runs, treasury payouts, claims, and beneficiaries."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeSection === "pay-runs" && (
            <button
              type="button"
              onClick={openCreatePayRun}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>{isAr ? "مسير رواتب جديد" : "New Pay Run"}</span>
            </button>
          )}
          {activeSection === "payments" && (
            <button
              type="button"
              onClick={() => openPaymentModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>{isAr ? "صرف دفعة موظف" : "New Employee Payment"}</span>
            </button>
          )}
          {activeSection === "claims" && (
            <button
              type="button"
              onClick={() => {
                setClEmpId(employees[0]?.id || "");
                setShowClaimModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>{isAr ? "مطالبة جديدة" : "Add Employee Claim"}</span>
            </button>
          )}
          {activeSection === "beneficiaries" && (
            <>
              {state.beneficiaries.length > 0 && (
                <button
                  type="button"
                  onClick={exportBeneficiariesCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  <span>{isAr ? "تصدير القائمة البنكية" : "Export Bank CSV"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openBenModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                <span>{isAr ? "إضافة مستفيد" : "Add Beneficiary"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.key === activeSection;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#dbeafe] text-black"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{isAr ? tab.labelAr : tab.labelEn}</span>
            </Link>
          );
        })}
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "الموظفون النشطون" : "Active Payroll Staff"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.activeStaff}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.beneficiariesCount} {isAr ? "مستفيد نشط" : "active beneficiaries"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "صافي الرواتب الشهرية" : "Monthly Net Payroll"}
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {fmt(kpis.monthlyPayrollNet)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {kpis.payRunsCount} {isAr ? "مسير رواتب" : "pay runs recorded"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "إجمالي المدفوعات المصروفة" : "Total Paid to Staff"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{fmt(kpis.paidTotal)}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {state.payments.length} {isAr ? "عملية صرف" : "payment vouchers"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "مطالبات قيد الانتظار" : "Open Employee Claims"}
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{fmt(kpis.pendingClaims)}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {state.claims.filter((c) => c.status === "PENDING").length}{" "}
            {isAr ? "بانتظار الموافقة" : "pending approval"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isAr ? "جاري التحميل..." : "Loading..."}</span>
        </div>
      ) : (
        <>
          {/* SECTION 1 & 2: EMPLOYEES / PAYROLL */}
          {(activeSection === "employees" || activeSection === "payroll") && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      isAr
                        ? "بحث عن موظف بالرمز أو الاسم أو القسم..."
                        : "Search employee code, name, department..."
                    }
                    className="w-full rounded-lg border border-slate-200 py-1.5 ps-9 pe-3 text-sm"
                  />
                </div>
                <Link
                  href="/employees"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <span>{isAr ? "إدارة ملفات الموظفين" : "Open Staff Directory"}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                      <th className="px-4 py-3 text-start">{isAr ? "الموظف" : "Employee"}</th>
                      <th className="px-4 py-3 text-start">{isAr ? "القسم / المسمى" : "Department & Role"}</th>
                      <th className="px-4 py-3 text-end">{isAr ? "الأساسي" : "Basic"}</th>
                      <th className="px-4 py-3 text-end">{isAr ? "البدلات" : "Allowances"}</th>
                      <th className="px-4 py-3 text-end">{isAr ? "الاستقطاعات" : "Deductions"}</th>
                      <th className="px-4 py-3 text-end">{isAr ? "الصافي" : "Net Pay"}</th>
                      <th className="px-4 py-3 text-start">{isAr ? "البنك / الآيبان" : "Bank / IBAN"}</th>
                      <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                          {isAr
                            ? "لا يوجد موظفون. أضف موظفين من قائمة الموظفين أولاً."
                            : "No employees found. Add staff members under Employees first."}
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const prof = state.payProfiles[emp.id] ?? {
                          employeeId: emp.id,
                          basicSalary: emp.salary,
                          housingAllowance: 0,
                          transportAllowance: 0,
                          otherAllowance: 0,
                          gosiDeductionPct: 0,
                          otherDeduction: 0,
                          paymentMethod: "BANK_TRANSFER" as const,
                          costCenterId: null,
                          notes: "",
                        };
                        const totals = computePayProfileTotals(prof);
                        const benCount = state.beneficiaries.filter(
                          (b) => b.employeeId === emp.id && b.isActive
                        ).length;
                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">
                                {isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {emp.employeeCode} · {emp.status}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              <div>{emp.jobTitle || "—"}</div>
                              <div className="text-[11px] text-slate-500">
                                {formatDepartmentWithCode(emp.department, departmentCodes) || emp.branch || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-end font-mono text-xs">
                              {prof.basicSalary.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-end font-mono text-xs text-emerald-700">
                              +{totals.allowances.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-end font-mono text-xs text-rose-700">
                              -{totals.totalDeductions.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-end font-mono text-sm font-bold text-slate-900">
                              {fmt(totals.netSalary)}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              <div>{emp.bankName || "—"}</div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {emp.bankIban || emp.bankAccountNumber || `${benCount} beneficiary(ies)`}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditProfile(emp)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  {isAr ? "تعديل الراتب" : "Salary Setup"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPayslipEmp(emp)}
                                  className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
                                  title={isAr ? "كشف راتب" : "Payslip"}
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPaymentModal({
                                      employeeId: emp.id,
                                      amount: totals.netSalary,
                                      paymentType: "SALARY",
                                    })
                                  }
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  {isAr ? "صرف" : "Pay"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 3: PAY RUNS */}
          {activeSection === "pay-runs" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3 text-start">#</th>
                    <th className="px-4 py-3 text-start">{isAr ? "المسير والشهر" : "Pay Run & Month"}</th>
                    <th className="px-4 py-3 text-center">{isAr ? "الموظفون" : "Staff"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "الإجمالي" : "Gross"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "الاستقطاعات" : "Deductions"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "الصافي" : "Net Pay"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "المدفوع" : "Paid"}</th>
                    <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.payRuns.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                        {isAr
                          ? "لا توجد مسيرات رواتب بعد. اضغط على 'مسير رواتب جديد'."
                          : 'No pay runs yet. Click "New Pay Run" to generate monthly payroll.'}
                      </td>
                    </tr>
                  ) : (
                    state.payRuns.map((pr) => (
                      <tr key={pr.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {pr.runNumber}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setViewPayRun(pr)}
                            className="font-semibold text-slate-900 hover:text-emerald-700"
                          >
                            {pr.title}
                          </button>
                          <div className="text-[11px] text-slate-500">
                            {pr.month} · Pay Date: {pr.payDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">{pr.items.length}</td>
                        <td className="px-4 py-3 text-end font-mono text-xs">{fmt(pr.totalGross)}</td>
                        <td className="px-4 py-3 text-end font-mono text-xs text-rose-700">
                          -{pr.totalDeductions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-end font-mono font-bold text-slate-900">
                          {fmt(pr.totalNet)}
                        </td>
                        <td className="px-4 py-3 text-end font-mono text-xs text-emerald-700">
                          {fmt(pr.totalPaid)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(
                              pr.status
                            )}`}
                          >
                            {pr.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => exportPayRunBankBatch(pr)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                              title={isAr ? "ملف التحويل البنكي CSV" : "Export Bank Transfer Batch CSV"}
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>{isAr ? "ملف البنك" : "Bank Batch"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewPayRun(pr)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isAr ? "تفاصيل" : "View"}
                            </button>
                            {pr.status === "DRAFT" && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void updatePayRunStatus(pr.id, "APPROVED")}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                {isAr ? "اعتماد وترحيل" : "Approve & Post"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void deleteResource("pay-run", pr.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* SECTION 4: EMPLOYEE PAYMENTS */}
          {activeSection === "payments" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3 text-start">#</th>
                    <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الموظف" : "Employee"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "النوع" : "Type"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الخزينة / الطريقة" : "Treasury & Method"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "المبلغ" : "Amount"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.payments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                        {isAr
                          ? "لا توجد مدفوعات موظفين بعد."
                          : 'No employee payments recorded yet. Click "New Employee Payment".'}
                      </td>
                    </tr>
                  ) : (
                    state.payments.map((p) => {
                      const emp = empMap.get(p.employeeId);
                      const tr = p.treasuryAccountId ? treasuryMap.get(p.treasuryAccountId) : null;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-slate-900">
                            {p.paymentNumber}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{p.paymentDate}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {emp ? (isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName) : p.employeeId}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              {p.paymentType}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>{tr ? tr.name : "—"}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.paymentMethod} {p.referenceNo ? `· Ref: ${p.referenceNo}` : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-end font-mono font-bold text-emerald-700">
                            {fmt(p.amount)}
                          </td>
                          <td className="px-4 py-3 text-end">
                            <button
                              type="button"
                              onClick={() => void deleteResource("payment", p.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* SECTION 5: EMPLOYEE CLAIMS */}
          {activeSection === "claims" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3 text-start">#</th>
                    <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الموظف" : "Employee"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الفئة والبيان" : "Category & Description"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "المبلغ" : "Amount"}</th>
                    <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.claims.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                        {isAr ? "لا توجد مطالبات موظفين بعد." : "No employee expense claims yet."}
                      </td>
                    </tr>
                  ) : (
                    state.claims.map((cl) => {
                      const emp = empMap.get(cl.employeeId);
                      return (
                        <tr key={cl.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-slate-900">
                            {cl.claimNumber}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{cl.claimDate}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {emp ? (isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName) : cl.employeeId}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold text-slate-800">{cl.category}</div>
                            <div className="text-slate-500">{cl.description}</div>
                          </td>
                          <td className="px-4 py-3 text-end font-mono font-bold text-slate-900">
                            {fmt(cl.amount)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(
                                cl.status
                              )}`}
                            >
                              {cl.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {cl.status === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void updateClaimStatus(cl.id, "APPROVED")}
                                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                    title="Approve"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void updateClaimStatus(cl.id, "REJECTED")}
                                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                                    title="Reject"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {cl.status === "APPROVED" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPaymentModal({
                                      employeeId: cl.employeeId,
                                      amount: cl.amount,
                                      paymentType: "CLAIM_REIMBURSEMENT",
                                      claimId: cl.id,
                                    })
                                  }
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  {isAr ? "تعويض" : "Reimburse"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void deleteResource("claim", cl.id)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* SECTION 6: BENEFICIARIES */}
          {activeSection === "beneficiaries" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3 text-start">{isAr ? "المستفيد" : "Beneficiary"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الموظف المرتبط" : "Linked Employee"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "الصلة" : "Relationship"}</th>
                    <th className="px-4 py-3 text-start">{isAr ? "البنك والآيبان" : "Bank & IBAN"}</th>
                    <th className="px-4 py-3 text-center">{isAr ? "افتراضي" : "Default"}</th>
                    <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.beneficiaries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                        {isAr ? "لا يوجد مستفيدون بعد." : "No beneficiaries configured yet."}
                      </td>
                    </tr>
                  ) : (
                    state.beneficiaries.map((b) => {
                      const emp = empMap.get(b.employeeId);
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">
                              {isAr && b.nameAr ? b.nameAr : b.name}
                            </div>
                            <div className="text-[11px] text-slate-500">{b.phone || b.accountHolder}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            {emp ? `${emp.employeeCode} — ${emp.fullName}` : "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{b.relationship}</td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-medium text-slate-800">
                              {b.bankName || "—"}
                              {b.bankBranchName ? ` · ${b.bankBranchName}` : ""}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {b.iban || b.accountNumber || "—"}
                            </div>
                            <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                                {b.bankCountry} · {b.payoutCurrency}
                              </span>
                              {b.routingCode && (
                                <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-semibold text-blue-700">
                                  {b.routingCode}
                                </span>
                              )}
                              {b.swiftCode && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                                  SWIFT: {b.swiftCode}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {b.isDefault ? (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                {isAr ? "افتراضي" : "Default"}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openBenModal(b)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteResource("beneficiary", b.id)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Modal 1: Salary Setup */}
      {editingProfileEmp && profForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveProfile}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isAr ? "إعداد الراتب والبدلات" : "Employee Salary Setup"}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingProfileEmp.employeeCode} — {editingProfileEmp.fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfileEmp(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الراتب الأساسي" : "Basic Salary"}
                </label>
                <AmountInput
                  value={profForm.basicSalary}
                  onChange={(e) =>
                    setProfForm({ ...profForm, basicSalary: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "بدل السكن" : "Housing Allowance"}
                </label>
                <AmountInput
                  value={profForm.housingAllowance}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      housingAllowance: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "بدل النقل" : "Transport Allowance"}
                </label>
                <AmountInput
                  value={profForm.transportAllowance}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      transportAllowance: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "بدلات أخرى" : "Other Allowances"}
                </label>
                <AmountInput
                  value={profForm.otherAllowance}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      otherAllowance: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? orgMeta.statutoryDeductionLabelAr : orgMeta.statutoryDeductionLabel}
                </label>
                <AmountInput
                  value={profForm.gosiDeductionPct}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      gosiDeductionPct: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "استقطاعات أخرى" : "Other Deductions"}
                </label>
                <AmountInput
                  value={profForm.otherDeduction}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      otherDeduction: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "طريقة الصرف" : "Payment Method"}
                </label>
                <select
                  value={profForm.paymentMethod}
                  onChange={(e) =>
                    setProfForm({
                      ...profForm,
                      paymentMethod: e.target.value as EmployeePayProfile["paymentMethod"],
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "مركز التكلفة" : "Cost Center"}
                </label>
                <SearchableSelect
                  value={profForm.costCenterId || ""}
                  onChange={(val) =>
                    setProfForm({ ...profForm, costCenterId: val || null })
                  }
                  placeholder="— None —"
                  options={costCenters.map((cc) => ({
                    value: cc.id,
                    label: `${cc.code} — ${cc.name}`,
                    keywords: `${cc.code} ${cc.name}`,
                  }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-slate-600">
                {isAr ? "صافي الراتب المحسوب:" : "Calculated Net Pay:"}
              </span>
              <span className="font-mono text-sm font-bold text-emerald-700">
                {fmt(computePayProfileTotals(profForm).netSalary)}
              </span>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setEditingProfileEmp(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {isAr ? "حفظ" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Printable Payslip */}
      {payslipEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "كشف راتب الموظف" : "Employee Payslip"}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{isAr ? "طباعة" : "Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayslipEmp(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {(() => {
              const prof = state.payProfiles[payslipEmp.id] ?? {
                employeeId: payslipEmp.id,
                basicSalary: payslipEmp.salary,
                housingAllowance: 0,
                transportAllowance: 0,
                otherAllowance: 0,
                gosiDeductionPct: 0,
                otherDeduction: 0,
                paymentMethod: "BANK_TRANSFER" as const,
                costCenterId: null,
                notes: "",
              };
              const tot = computePayProfileTotals(prof);
              return (
                <div className="print-container space-y-4 text-xs">
                  <div className="flex justify-between border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-base font-bold text-slate-900">{orgName}</p>
                      <p className="text-slate-500">Monthly Payslip Statement</p>
                    </div>
                    <div className="text-end">
                      <p className="font-bold text-slate-900">{payslipEmp.fullName}</p>
                      <p className="font-mono text-slate-500">
                        {payslipEmp.employeeCode} · {payslipEmp.department || "General"}
                      </p>
                    </div>
                  </div>
                  <table className="w-full border-collapse">
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2 text-slate-600">Basic Salary</td>
                        <td className="py-2 text-end font-mono font-semibold">{fmt(prof.basicSalary)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-600">Housing Allowance</td>
                        <td className="py-2 text-end font-mono text-emerald-700">+{fmt(prof.housingAllowance)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-600">Transport Allowance</td>
                        <td className="py-2 text-end font-mono text-emerald-700">+{fmt(prof.transportAllowance)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-600">Other Allowances</td>
                        <td className="py-2 text-end font-mono text-emerald-700">+{fmt(prof.otherAllowance)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-600">GOSI / Insurance ({prof.gosiDeductionPct}%)</td>
                        <td className="py-2 text-end font-mono text-rose-700">-{fmt(tot.gosiAmount)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-600">Other Deductions</td>
                        <td className="py-2 text-end font-mono text-rose-700">-{fmt(prof.otherDeduction)}</td>
                      </tr>
                      <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                        <td className="py-2.5 text-slate-900">Net Payable Salary</td>
                        <td className="py-2.5 text-end font-mono text-sm text-emerald-700">
                          {fmt(tot.netSalary)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  {payslipEmp.bankIban && (
                    <p className="text-[11px] text-slate-500">
                      Bank: {payslipEmp.bankName} · IBAN: {payslipEmp.bankIban}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Modal 3: Create Pay Run */}
      {showPayRunModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={createPayRun}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إنشاء مسير رواتب شهري" : "New Monthly Pay Run"}
              </h3>
              <button
                type="button"
                onClick={() => setShowPayRunModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Month *</label>
                  <input
                    type="month"
                    required
                    value={prMonth}
                    onChange={(e) => {
                      setPrMonth(e.target.value);
                      setPrTitle(`Payroll ${e.target.value}`);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Title *</label>
                  <input
                    type="text"
                    required
                    value={prTitle}
                    onChange={(e) => setPrTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Pay Date</label>
                  <input
                    type="date"
                    value={prPayDate}
                    onChange={(e) => setPrPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 text-start">Employee</th>
                      <th className="px-3 py-2 text-end">Gross</th>
                      <th className="px-3 py-2 text-end">Overtime (+)</th>
                      <th className="px-3 py-2 text-end">Extra Ded. (-)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees
                      .filter((e) => e.status === "ACTIVE")
                      .map((emp) => {
                        const prof = state.payProfiles[emp.id];
                        const gross = prof
                          ? computePayProfileTotals(prof).grossSalary
                          : emp.salary;
                        const adj = prAdjustments[emp.id] || {
                          overtime: "",
                          extraDeduction: "",
                        };
                        return (
                          <tr key={emp.id}>
                            <td className="px-3 py-2 font-medium">
                              {emp.employeeCode} — {emp.fullName}
                            </td>
                            <td className="px-3 py-2 text-end font-mono">{gross.toFixed(2)}</td>
                            <td className="px-3 py-2 text-end">
                              <AmountInput
                                value={adj.overtime}
                                onChange={(e) =>
                                  setPrAdjustments({
                                    ...prAdjustments,
                                    [emp.id]: { ...adj, overtime: e.target.value },
                                  })
                                }
                                placeholder="0.00"
                                className="w-24 rounded border border-slate-200 px-2 py-1 text-end font-mono"
                              />
                            </td>
                            <td className="px-3 py-2 text-end">
                              <AmountInput
                                value={adj.extraDeduction}
                                onChange={(e) =>
                                  setPrAdjustments({
                                    ...prAdjustments,
                                    [emp.id]: { ...adj, extraDeduction: e.target.value },
                                  })
                                }
                                placeholder="0.00"
                                className="w-24 rounded border border-slate-200 px-2 py-1 text-end font-mono"
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
                <input
                  type="text"
                  value={prNotes}
                  onChange={(e) => setPrNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowPayRunModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Generate Pay Run
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 4: View Pay Run Details */}
      {viewPayRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {viewPayRun.runNumber} — {viewPayRun.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Status: {viewPayRun.status} · Pay Date: {viewPayRun.payDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewPayRun(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 text-start">Employee</th>
                    <th className="px-3 py-2 text-end">Basic + Allow.</th>
                    <th className="px-3 py-2 text-end">Overtime</th>
                    <th className="px-3 py-2 text-end">Deductions</th>
                    <th className="px-3 py-2 text-end">Net Pay</th>
                    <th className="px-3 py-2 text-end">Paid</th>
                    <th className="px-3 py-2 text-end">Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewPayRun.items.map((it) => {
                    const remaining = Math.max(0, it.netPay - it.paidAmount);
                    return (
                      <tr key={it.employeeId}>
                        <td className="px-3 py-2 font-medium">
                          {it.employeeCode} — {it.fullName}
                        </td>
                        <td className="px-3 py-2 text-end font-mono">
                          {(it.basicSalary + it.allowances).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-end font-mono">{it.overtime.toFixed(2)}</td>
                        <td className="px-3 py-2 text-end font-mono text-rose-700">
                          -{it.deductions.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-end font-mono font-bold">
                          {it.netPay.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-end font-mono text-emerald-700">
                          {it.paidAmount.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-end">
                          {remaining > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setViewPayRun(null);
                                openPaymentModal({
                                  employeeId: it.employeeId,
                                  amount: remaining,
                                  paymentType: "SALARY",
                                  payRunId: viewPayRun.id,
                                });
                              }}
                              className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              Pay
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-700">Paid</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Record Employee Payment */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={savePayment}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "تسجيل دفعة موظف" : "Record Employee Payment"}
              </h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Employee *</label>
                <SearchableSelect
                  required
                  value={payEmpId}
                  onChange={(val) => setPayEmpId(val)}
                  placeholder="Select employee..."
                  options={employees.map((e) => ({
                    value: e.id,
                    label: `${e.employeeCode} — ${e.fullName}`,
                    keywords: `${e.employeeCode} ${e.fullName} ${e.fullNameAr ?? ""}`,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Type</label>
                <select
                  value={payType}
                  onChange={(e) => setPayType(e.target.value as EmployeePaymentType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="SALARY">Salary</option>
                  <option value="ADVANCE">Salary Advance</option>
                  <option value="BONUS">Bonus</option>
                  <option value="CLAIM_REIMBURSEMENT">Claim Reimbursement</option>
                  <option value="END_OF_SERVICE">End of Service</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Amount ({currency}) *</label>
                <AmountInput
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Payment Date</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Treasury / Bank</label>
                <select
                  value={payTreasuryId}
                  onChange={(e) => setPayTreasuryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">— Select Account —</option>
                  {treasuries.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.currentBalance.toFixed(2)} {t.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Beneficiary (Optional)</label>
                <select
                  value={payBenId}
                  onChange={(e) => setPayBenId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">— Employee Direct —</option>
                  {state.beneficiaries
                    .filter((b) => b.employeeId === payEmpId && b.isActive)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.bankName || b.relationship})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Method</label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as "BANK_TRANSFER" | "CASH" | "CHEQUE")
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Reference #</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 6: Add Employee Claim */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveClaim}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إضافة مطالبة موظف" : "Add Employee Claim"}
              </h3>
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Employee *</label>
              <SearchableSelect
                required
                value={clEmpId}
                onChange={(val) => setClEmpId(val)}
                placeholder="Select employee..."
                options={employees.map((e) => ({
                  value: e.id,
                  label: `${e.employeeCode} — ${e.fullName}`,
                  keywords: `${e.employeeCode} ${e.fullName} ${e.fullNameAr ?? ""}`,
                }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
                <select
                  value={clCategory}
                  onChange={(e) => setClCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Travel">Travel</option>
                  <option value="Fuel">Fuel & Transport</option>
                  <option value="Accommodation">Accommodation</option>
                  <option value="Meals">Client Meals</option>
                  <option value="Medical">Medical</option>
                  <option value="Office">Office Supplies</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Amount ({currency}) *</label>
                <AmountInput
                  required
                  value={clAmount}
                  onChange={(e) => setClAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Claim Date</label>
                <input
                  type="date"
                  value={clDate}
                  onChange={(e) => setClDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Cost Center</label>
                <SearchableSelect
                  value={clCostCenterId}
                  onChange={(val) => setClCostCenterId(val)}
                  placeholder="— None —"
                  options={costCenters.map((cc) => ({
                    value: cc.id,
                    label: `${cc.code} — ${cc.name}`,
                    keywords: `${cc.code} ${cc.name}`,
                  }))}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Description *</label>
              <input
                type="text"
                required
                value={clDesc}
                onChange={(e) => setClDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Receipt Reference</label>
              <input
                type="text"
                value={clReceiptRef}
                onChange={(e) => setClReceiptRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Submit Claim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 7: Add / Edit Beneficiary */}
      {showBenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveBeneficiary}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingBenId
                    ? isAr
                      ? "تعديل مستفيد"
                      : "Edit Beneficiary"
                    : isAr
                      ? "إضافة مستفيد"
                      : "Add Beneficiary"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr
                    ? "بيانات الحساب البنكي الدولي والمحلي (IBAN / IFSC / SWIFT / الفرع) الجاهزة للتحويل البنكي."
                    : "Domestic & international banking details (Branch, IBAN, IFSC / Routing, SWIFT) ready for bank batch transfers."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBenModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[220px] flex-1">
                  <label className="mb-1 block text-xs font-medium text-slate-700">Employee *</label>
                  <SearchableSelect
                    required
                    value={benEmpId}
                    onChange={(val) => setBenEmpId(val)}
                    placeholder="Select employee..."
                    options={employees.map((e) => ({
                      value: e.id,
                      label: `${e.employeeCode} — ${e.fullName}`,
                      keywords: `${e.employeeCode} ${e.fullName} ${e.fullNameAr ?? ""}`,
                    }))}
                  />
                </div>
                <button
                  type="button"
                  onClick={copyBankFromEmployee}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Copy Staff Bank
                </button>
              </div>

              {/* Identity */}
              <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Beneficiary Name *</label>
                  <input
                    type="text"
                    required
                    value={benName}
                    onChange={(e) => setBenName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Name (Arabic)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={benNameAr}
                      onChange={(e) => setBenNameAr(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Relationship</label>
                  <select
                    value={benRel}
                    onChange={(e) => setBenRel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Self">Self (Employee)</option>
                    <option value="Spouse / Family">Spouse / Family</option>
                    <option value="Remittance">Remittance Recipient</option>
                    <option value="EOSB">End of Service (EOSB)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr
                      ? `${orgMeta.personalIdLabelAr} / جواز السفر`
                      : `${orgMeta.personalIdLabel} / Passport`}
                  </label>
                  <input
                    type="text"
                    value={benNationalId}
                    onChange={(e) => setBenNationalId(e.target.value)}
                    placeholder={orgMeta.personalIdPlaceholder}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Email (Payment Advice)</label>
                  <input
                    type="email"
                    value={benEmail}
                    onChange={(e) => setBenEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={benPhone}
                    onChange={(e) => setBenPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {(() => {
                const benBankMeta = getCountryFormMeta(benCountry).bank;
                return (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Bank &amp; Routing Details
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Bank Country</label>
                        <SearchableSelect
                          value={benCountry}
                          onChange={(code) => {
                            setBenCountry(code);
                            const meta = getRoutingCodeMeta(code);
                            setBenCurrency(meta.defaultCurrency);
                          }}
                          placeholder="Select bank country..."
                          options={BANK_COUNTRIES.map((c) => ({
                            value: c.code,
                            label: isAr ? c.labelAr : c.labelEn,
                            keywords: `${c.code} ${c.labelEn} ${c.labelAr} ${c.defaultCurrency}`,
                          }))}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Payout Currency</label>
                        <input
                          type="text"
                          value={benCurrency}
                          onChange={(e) => setBenCurrency(e.target.value.toUpperCase())}
                          placeholder={benBankMeta.defaultCurrency}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Account Holder Name</label>
                        <input
                          type="text"
                          value={benHolder}
                          onChange={(e) => setBenHolder(e.target.value)}
                          placeholder="Exact name on bank account"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Bank Name</label>
                        <input
                          type="text"
                          value={benBank}
                          onChange={(e) => setBenBank(e.target.value)}
                          placeholder={benBankMeta.bankNamePlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Branch Name / City</label>
                        <input
                          type="text"
                          value={benBranch}
                          onChange={(e) => setBenBranch(e.target.value)}
                          placeholder={benBankMeta.branchPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Account Number</label>
                        <input
                          type="text"
                          value={benAccNo}
                          onChange={(e) => setBenAccNo(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          {isAr ? benBankMeta.ibanLabelAr : benBankMeta.ibanLabelEn}
                        </label>
                        <input
                          type="text"
                          value={benIban}
                          onChange={(e) => setBenIban(e.target.value)}
                          placeholder={benBankMeta.ibanPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">SWIFT / BIC Code</label>
                        <input
                          type="text"
                          value={benSwift}
                          onChange={(e) => setBenSwift(e.target.value.toUpperCase())}
                          placeholder={benBankMeta.swiftPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          {isAr ? benBankMeta.routingLabelAr : benBankMeta.routingLabelEn}
                        </label>
                        <input
                          type="text"
                          value={benRouting}
                          onChange={(e) => setBenRouting(e.target.value.toUpperCase())}
                          placeholder={benBankMeta.routingPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Bank Address (Optional)</label>
                        <input
                          type="text"
                          value={benBankAddr}
                          onChange={(e) => setBenBankAddr(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
                        <input
                          type="text"
                          value={benNotes}
                          onChange={(e) => setBenNotes(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={benDefault}
                  onChange={(e) => setBenDefault(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>Default payout beneficiary for this employee</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowBenModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
