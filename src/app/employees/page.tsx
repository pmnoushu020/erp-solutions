"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Camera,
  Download,
  Eye,
  KeyRound,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  Users,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { formatDepartmentWithCode } from "@/lib/employees";
import { BANK_COUNTRIES, getRoutingCodeMeta } from "@/lib/hr-payroll";

interface RoleItem {
  id: string;
  name: string;
  nameAr: string | null;
}

interface TreasuryOption {
  id: string;
  name: string;
  nameAr: string | null;
  type: string;
  currency: string;
  currentBalance?: string | number;
}

interface WarehouseOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface EmployeeRecord {
  id: string;
  employeeCode: string;
  photoUrl: string | null;
  firstName: string;
  surname: string | null;
  lastName: string | null;
  fullName: string;
  fullNameAr: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  jobTitle: string | null;
  department: string | null;
  branch: string | null;
  employmentType: string;
  status: string;
  hireDate: string | null;
  salary: string | number;
  currency: string;
  nationalId: string | null;
  address: string | null;
  bankName: string | null;
  bankAccountHolder: string | null;
  bankAccountNumber: string | null;
  bankIban: string | null;
  bankSwiftCode: string | null;
  bankCountry?: string;
  bankBranchName?: string;
  routingCode?: string;
  notes: string | null;
  roleId: string | null;
  role: RoleItem | null;
  defaultTreasuryId: string | null;
  defaultTreasury: TreasuryOption | null;
  defaultWarehouseId: string | null;
  defaultWarehouse: WarehouseOption | null;
  allowSystemAccess: boolean;
  username: string | null;
  language: string;
  createdAt: string;
}

interface EmployeeSettingsMeta {
  departments: string[];
  departmentCodes?: Record<string, string>;
  jobTitles: string[];
  defaultEmploymentType: string;
  defaultCurrency: string;
  defaultRoleId: string;
  allowSystemAccessByDefault: boolean;
}

interface BranchOption {
  id: string;
  branchCode: string;
  branchName: string;
  city: string | null;
}

interface EmployeeProfileDetail {
  employee: EmployeeRecord & {
    role?: RoleItem & { permissions?: Record<string, Record<string, boolean>> };
  };
  assignedAssets: Array<{
    id: string;
    assetCode: string;
    name: string;
    status: string;
    purchaseCost: string | number;
    currency: string;
  }>;
  recentLogs: Array<{
    id: string;
    action: string;
    entityLabel: string;
    createdAt: string;
  }>;
}

const STATUS_BADGE: Record<string, { en: string; ar: string; cls: string }> = {
  ACTIVE: { en: "Active", ar: "نشط", cls: "bg-emerald-50 text-emerald-700" },
  INACTIVE: { en: "Inactive", ar: "غير نشط", cls: "bg-slate-100 text-slate-600" },
  ON_LEAVE: { en: "On Leave", ar: "في إجازة", cls: "bg-amber-50 text-amber-700" },
  TERMINATED: { en: "Terminated", ar: "منتهي الخدمة", cls: "bg-rose-50 text-rose-700" },
};

export default function ManageEmployeesPage() {
  const { locale, t } = useLanguage();
  const { activeCurrencies, workspace } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [settingsMeta, setSettingsMeta] = useState<EmployeeSettingsMeta>({
    departments: [],
    departmentCodes: {},
    jobTitles: [],
    defaultEmploymentType: "FULL_TIME",
    defaultCurrency,
    defaultRoleId: "",
    allowSystemAccessByDefault: true,
  });
  const [nextCode, setNextCode] = useState("EMP-0001");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [profileDetail, setProfileDetail] = useState<EmployeeProfileDetail | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Form fields
  const [employeeCode, setEmployeeCode] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [lastName, setLastName] = useState("");
  const [fullNameAr, setFullNameAr] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [department, setDepartment] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [branch, setBranch] = useState("");
  const [employmentType, setEmploymentType] = useState("FULL_TIME");
  const [status, setStatus] = useState("ACTIVE");
  const [hireDate, setHireDate] = useState("");
  const [salary, setSalary] = useState("0");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [roleId, setRoleId] = useState("");
  const [defaultTreasuryId, setDefaultTreasuryId] = useState("");
  const [defaultWarehouseId, setDefaultWarehouseId] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [address, setAddress] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankCountry, setBankCountry] = useState("SA");
  const [bankBranchName, setBankBranchName] = useState("");
  const [routingCode, setRoutingCode] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIban, setBankIban] = useState("");
  const [bankSwiftCode, setBankSwiftCode] = useState("");
  const [allowSystemAccess, setAllowSystemAccess] = useState(true);
  const [username, setUsername] = useState("");
  const [language, setLanguage] = useState("en");
  const [notes, setNotes] = useState("");

  // Quick-add Department / Job Title inside Add/Edit Employee modal
  const [showQuickDept, setShowQuickDept] = useState(false);
  const [quickDeptName, setQuickDeptName] = useState("");
  const [quickDeptCode, setQuickDeptCode] = useState("");
  const [showQuickTitle, setShowQuickTitle] = useState(false);
  const [quickJobTitle, setQuickJobTitle] = useState("");
  const [savingOption, setSavingOption] = useState(false);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/employees", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load employees.");
        return;
      }
      setEmployees(Array.isArray(data.employees) ? data.employees : []);
      setRoles(Array.isArray(data.roles) ? data.roles : []);
      setTreasuries(Array.isArray(data.treasuries) ? data.treasuries : []);
      setWarehouses(Array.isArray(data.warehouses) ? data.warehouses : []);
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      if (data.settings) setSettingsMeta(data.settings);
      if (data.nextCode) setNextCode(data.nextCode);
    } catch {
      setError(isAr ? "تعذر تحميل بيانات الموظفين" : "Failed to load employees.");
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const departmentsList = useMemo(() => {
    const set = new Set(settingsMeta.departments || []);
    for (const e of employees) {
      if (e.department) set.add(e.department);
    }
    return Array.from(set);
  }, [settingsMeta.departments, employees]);

  const jobTitlesList = useMemo(() => {
    const set = new Set(settingsMeta.jobTitles || []);
    for (const e of employees) {
      if (e.jobTitle) set.add(e.jobTitle);
    }
    return Array.from(set);
  }, [settingsMeta.jobTitles, employees]);

  const saveEmployeeSettingsMeta = async (nextMeta: EmployeeSettingsMeta) => {
    setSavingOption(true);
    try {
      const res = await fetch("/api/employees/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextMeta),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.settings) setSettingsMeta(d.settings);
      }
    } finally {
      setSavingOption(false);
    }
  };

  const handleQuickAddDepartment = async () => {
    const name = quickDeptName.trim();
    const code = quickDeptCode.trim();
    if (!name) return;
    const nextDepts = settingsMeta.departments.includes(name)
      ? settingsMeta.departments
      : [...settingsMeta.departments, name];
    const nextCodes = { ...(settingsMeta.departmentCodes || {}) };
    if (code) nextCodes[name] = code;
    const updated = {
      ...settingsMeta,
      departments: nextDepts,
      departmentCodes: nextCodes,
    };
    setSettingsMeta(updated);
    setDepartment(name);
    setQuickDeptName("");
    setQuickDeptCode("");
    setShowQuickDept(false);
    await saveEmployeeSettingsMeta(updated);
  };

  const handleQuickAddJobTitle = async () => {
    const title = quickJobTitle.trim();
    if (!title) return;
    const nextTitles = settingsMeta.jobTitles.includes(title)
      ? settingsMeta.jobTitles
      : [...settingsMeta.jobTitles, title];
    const updated = { ...settingsMeta, jobTitles: nextTitles };
    setSettingsMeta(updated);
    setJobTitle(title);
    setQuickJobTitle("");
    setShowQuickTitle(false);
    await saveEmployeeSettingsMeta(updated);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (statusFilter !== "ALL" && emp.status !== statusFilter) return false;
      if (roleFilter !== "ALL" && emp.roleId !== roleFilter) return false;
      if (deptFilter !== "ALL" && emp.department !== deptFilter) return false;
      if (q) {
        const hay = [
          emp.employeeCode,
          emp.fullName,
          emp.surname ?? "",
          emp.fullNameAr ?? "",
          emp.nationalId ?? "",
          emp.email ?? "",
          emp.phone ?? "",
          emp.mobile ?? "",
          emp.department ?? "",
          emp.jobTitle ?? "",
          emp.bankName ?? "",
          emp.bankIban ?? "",
          emp.role?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, search, statusFilter, roleFilter, deptFilter]);

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status === "ACTIVE").length;
    const onLeave = employees.filter((e) => e.status === "ON_LEAVE").length;
    const systemUsers = employees.filter((e) => e.allowSystemAccess).length;
    const monthlyPayroll = employees
      .filter((e) => e.status === "ACTIVE")
      .reduce((s, e) => s + Number(e.salary || 0), 0);
    return { total, active, onLeave, systemUsers, monthlyPayroll };
  }, [employees]);

  const openAdd = () => {
    setEditingId(null);
    setEmployeeCode(nextCode);
    setPhotoUrl("");
    setFirstName("");
    setSurname("");
    setLastName("");
    setFullNameAr("");
    setEmail("");
    setPhone("");
    setMobile("");
    setDepartment(settingsMeta.departments[0] ?? "");
    setJobTitle(settingsMeta.jobTitles[0] ?? "");
    setBranch("");
    setEmploymentType(settingsMeta.defaultEmploymentType || "FULL_TIME");
    setStatus("ACTIVE");
    setHireDate(new Date().toISOString().slice(0, 10));
    setSalary("0");
    setCurrency(settingsMeta.defaultCurrency || defaultCurrency);
    setRoleId(settingsMeta.defaultRoleId || roles[0]?.id || "");
    setDefaultTreasuryId(treasuries[0]?.id ?? "");
    setDefaultWarehouseId(warehouses[0]?.id ?? "");
    setNationalId("");
    setAddress("");
    setBankName("");
    setBankCountry("SA");
    setBankBranchName("");
    setRoutingCode("");
    setBankAccountHolder("");
    setBankAccountNumber("");
    setBankIban("");
    setBankSwiftCode("");
    setAllowSystemAccess(settingsMeta.allowSystemAccessByDefault ?? true);
    setUsername("");
    setLanguage(locale);
    setNotes("");
    setShowQuickDept(false);
    setShowQuickTitle(false);
    setError(null);
    setShowFormModal(true);
  };

  const openEdit = (emp: EmployeeRecord) => {
    setEditingId(emp.id);
    setEmployeeCode(emp.employeeCode);
    setPhotoUrl(emp.photoUrl ?? "");
    setFirstName(emp.firstName || emp.fullName.split(/\s+/)[0] || "");
    setSurname(emp.surname ?? "");
    setLastName(emp.lastName ?? "");
    setFullNameAr(emp.fullNameAr ?? "");
    setEmail(emp.email ?? "");
    setPhone(emp.phone ?? "");
    setMobile(emp.mobile ?? "");
    setDepartment(emp.department ?? "");
    setJobTitle(emp.jobTitle ?? "");
    setBranch(emp.branch ?? "");
    setEmploymentType(emp.employmentType || "FULL_TIME");
    setStatus(emp.status || "ACTIVE");
    setHireDate(emp.hireDate ? emp.hireDate.slice(0, 10) : "");
    setSalary(String(Number(emp.salary || 0)));
    setCurrency(emp.currency || defaultCurrency);
    setRoleId(emp.roleId ?? "");
    setDefaultTreasuryId(emp.defaultTreasuryId ?? "");
    setDefaultWarehouseId(emp.defaultWarehouseId ?? "");
    setNationalId(emp.nationalId ?? "");
    setAddress(emp.address ?? "");
    setBankName(emp.bankName ?? "");
    setBankCountry(emp.bankCountry ?? "SA");
    setBankBranchName(emp.bankBranchName ?? "");
    setRoutingCode(emp.routingCode ?? "");
    setBankAccountHolder(emp.bankAccountHolder ?? "");
    setBankAccountNumber(emp.bankAccountNumber ?? "");
    setBankIban(emp.bankIban ?? "");
    setBankSwiftCode(emp.bankSwiftCode ?? "");
    setAllowSystemAccess(emp.allowSystemAccess);
    setUsername(emp.username ?? "");
    setLanguage(emp.language || "en");
    setNotes(emp.notes ?? "");
    setShowQuickDept(false);
    setShowQuickTitle(false);
    setError(null);
    setShowFormModal(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(isAr ? "يرجى اختيار ملف صورة صالح" : "Please choose a valid image file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(isAr ? "حجم الصورة يتجاوز 2 ميجابايت" : "Image file exceeds the 2 MB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const openProfile = async (id: string) => {
    try {
      const res = await fetch(`/api/employees/${id}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setProfileDetail(json);
      }
    } catch {
      // ignore
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const combinedFullName = [firstName.trim(), surname.trim(), lastName.trim()]
      .filter(Boolean)
      .join(" ");
    if (!combinedFullName) {
      setError(isAr ? "الاسم الأول للموظف مطلوب" : "Employee first name is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        employeeCode: employeeCode.trim() || undefined,
        photoUrl: photoUrl.trim() || null,
        firstName: firstName.trim(),
        surname: surname.trim() || null,
        lastName: lastName.trim() || null,
        fullName: combinedFullName,
        fullNameAr: fullNameAr.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        mobile: mobile.trim() || null,
        department: department.trim() || null,
        jobTitle: jobTitle.trim() || null,
        branch: branch.trim() || null,
        employmentType,
        status,
        hireDate: hireDate || null,
        salary: Number(salary) || 0,
        currency,
        roleId: roleId || null,
        defaultTreasuryId: defaultTreasuryId || null,
        defaultWarehouseId: defaultWarehouseId || null,
        nationalId: nationalId.trim() || null,
        address: address.trim() || null,
        bankName: bankName.trim() || null,
        bankCountry,
        bankBranchName: bankBranchName.trim() || "",
        routingCode: routingCode.trim() || "",
        bankAccountHolder: bankAccountHolder.trim() || null,
        bankAccountNumber: bankAccountNumber.trim() || null,
        bankIban: bankIban.trim() || null,
        bankSwiftCode: bankSwiftCode.trim() || null,
        allowSystemAccess,
        username: username.trim() || null,
        language,
        notes: notes.trim() || null,
      };
      const res = await fetch(
        editingId ? `/api/employees/${editingId}` : "/api/employees",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save employee.");
        return;
      }
      setShowFormModal(false);
      await loadEmployees();
      setNotice(
        editingId
          ? isAr
            ? "تم تحديث بيانات الموظف وربطه بالأقسام المرتبطة."
            : "Employee updated and synced with connected modules."
          : isAr
            ? "تم إضافة الموظف بنجاح."
            : "Employee created successfully."
      );
      setTimeout(() => setNotice(null), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (emp: EmployeeRecord) => {
    if (
      !window.confirm(
        isAr ? `حذف الموظف "${emp.fullName}"؟` : `Delete employee "${emp.fullName}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/employees/${emp.id}`, { method: "DELETE" });
    if (res.ok) {
      await loadEmployees();
      setNotice(isAr ? "تم حذف الموظف." : "Employee removed.");
      setTimeout(() => setNotice(null), 3000);
    }
  };

  const exportCsv = () => {
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Code",
      "First Name",
      "Surname",
      "Last Name",
      "Full Name",
      "ID Number",
      "Address",
      "Department Code",
      "Department",
      "Job Title",
      "Role",
      "Email",
      "Phone",
      "Default Treasury",
      "Default Warehouse",
      "Bank Name",
      "Account Number",
      "IBAN",
      "Salary",
      "Currency",
      "Status",
    ];
    const rows = filtered.map((e) => [
      e.employeeCode,
      e.firstName,
      e.surname ?? "",
      e.lastName ?? "",
      e.fullName,
      e.nationalId ?? "",
      e.address ?? "",
      e.department ? (settingsMeta.departmentCodes?.[e.department] ?? "") : "",
      e.department ?? "",
      e.jobTitle ?? "",
      e.role?.name ?? "",
      e.email ?? "",
      e.mobile || e.phone || "",
      e.defaultTreasury?.name ?? "",
      e.defaultWarehouse?.name ?? "",
      e.bankName ?? "",
      e.bankAccountNumber ?? "",
      e.bankIban ?? "",
      String(Number(e.salary || 0).toFixed(2)),
      e.currency,
      e.status,
    ]);
    const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "employees.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إدارة الموظفين" : "Manage Employees"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة ملفات الموظفين والأدوار وربطهم بالخزائن والمستودعات والأصول."
              : "Manage staff directory, roles, and connected default treasuries, warehouses, and assets."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/employees/roles"
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#2b58c8]" />
            <span>{isAr ? "إدارة الأدوار" : "Manage Roles"}</span>
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير" : "Export"}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
          >
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إضافة موظف" : "Add Employee"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "إجمالي الموظفين" : "Total Employees"}</span>
            <Users className="h-4 w-4 text-[#2b58c8]" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "الموظفون النشطون" : "Active Staff"}</span>
            <UserCheck className="h-4 w-4 text-[#5cb071]" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-emerald-700">{stats.active}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "وصول النظام" : "System Access Enabled"}</span>
            <KeyRound className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">{stats.systemUsers}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "إجمالي الرواتب الشهرية" : "Active Monthly Payroll"}</span>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {formatCurrency(stats.monthlyPayroll, defaultCurrency, locale)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr ? "بحث بالاسم، الرمز، البريد، الوظيفة..." : "Search name, code, email, role..."
            }
            className="w-full rounded-xs border border-slate-300 bg-white py-1.5 pe-3 ps-8 text-xs outline-none focus:border-[#2b58c8]"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="ALL">{isAr ? "كل الأقسام" : "All Departments"}</option>
          {departmentsList.map((d) => (
            <option key={d} value={d}>
              {formatDepartmentWithCode(d, settingsMeta.departmentCodes)}
            </option>
          ))}
        </select>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="ALL">{isAr ? "كل الأدوار" : "All Roles"}</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {isAr && r.nameAr ? r.nameAr : r.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="ALL">{isAr ? "كل الحالات" : "All Statuses"}</option>
          <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
          <option value="ON_LEAVE">{isAr ? "في إجازة" : "On Leave"}</option>
          <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
          <option value="TERMINATED">{isAr ? "منتهي الخدمة" : "Terminated"}</option>
        </select>
      </div>

      {/* Employees Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : (
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                <th className="px-3.5 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
                <th className="px-3.5 py-3 text-start">{isAr ? "الموظف" : "Employee"}</th>
                <th className="px-3.5 py-3 text-start">{isAr ? "القسم والوظيفة" : "Department & Title"}</th>
                <th className="px-3.5 py-3 text-start">{isAr ? "الدور" : "Role"}</th>
                <th className="px-3.5 py-3 text-start">{isAr ? "التواصل" : "Contact"}</th>
                <th className="px-3.5 py-3 text-start">{isAr ? "الخزينة الافتراضية" : "Default Treasury"}</th>
                <th className="px-3.5 py-3 text-end">{isAr ? "الراتب" : "Salary"}</th>
                <th className="px-3.5 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-3.5 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-slate-500">
                    {isAr
                      ? 'لا يوجد موظفون بعد. اضغط على "إضافة موظف" للبدء.'
                      : 'No employees found. Click "Add Employee" to add your first team member.'}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => {
                  const st = STATUS_BADGE[emp.status] ?? STATUS_BADGE.ACTIVE;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-3 font-mono text-xs font-semibold text-slate-700">
                        {emp.employeeCode}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2.5">
                          {emp.photoUrl ? (
                            <img
                              src={emp.photoUrl}
                              alt={emp.fullName}
                              className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600">
                              {(emp.firstName?.[0] || emp.fullName?.[0] || "E").toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void openProfile(emp.id)}
                                className="text-start font-semibold text-slate-900 hover:text-[#2b58c8]"
                              >
                                {isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName}
                              </button>
                              {emp.allowSystemAccess && (
                                <span className="inline-flex items-center rounded-xs bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-[#2b58c8]">
                                  {isAr ? "دخول النظام" : "Access"}
                                </span>
                              )}
                            </div>
                            {emp.nationalId && (
                              <p className="font-mono text-[11px] text-slate-400">
                                ID: {emp.nationalId}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-xs">
                        <p className="font-medium text-slate-800">
                          {formatDepartmentWithCode(emp.department, settingsMeta.departmentCodes) || "—"}
                        </p>
                        <p className="text-slate-500">{emp.jobTitle || "—"}</p>
                      </td>
                      <td className="px-3.5 py-3 text-xs">
                        {emp.role ? (
                          <span className="inline-flex items-center gap-1 rounded-xs bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                            <ShieldCheck className="h-3 w-3 text-[#2b58c8]" />
                            {isAr && emp.role.nameAr ? emp.role.nameAr : emp.role.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-xs text-slate-600">
                        {emp.email && (
                          <p className="flex items-center gap-1">
                            <Mail className="h-3 w-3 text-slate-400" />
                            <span>{emp.email}</span>
                          </p>
                        )}
                        {(emp.mobile || emp.phone) && (
                          <p className="flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            <span>{emp.mobile || emp.phone}</span>
                          </p>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-xs">
                        {emp.defaultTreasury ? (
                          <Link
                            href={`/finance/accounts/${emp.defaultTreasury.id}`}
                            className="inline-flex items-center gap-1 font-medium text-[#2b58c8] hover:underline"
                          >
                            <Landmark className="h-3 w-3" />
                            <span>{emp.defaultTreasury.name}</span>
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-end font-mono text-xs font-semibold text-slate-800">
                        {formatCurrency(emp.salary, emp.currency || defaultCurrency, locale)}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                          {isAr ? st.ar : st.en}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-end">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void openProfile(emp.id)}
                            className="rounded-xs p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#2b58c8]"
                            title={isAr ? "عرض" : "View"}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            className="rounded-xs p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={isAr ? "تعديل" : "Edit"}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(emp)}
                            className="rounded-xs p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title={isAr ? "حذف" : "Delete"}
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
        )}
      </div>

      {/* Add / Edit Employee Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل بيانات الموظف" : "Edit Employee"
                  : isAr ? "إضافة موظف جديد" : "Add New Employee"}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Employee Photo + Identity Row */}
            <div className="flex flex-wrap items-center gap-4 rounded-xs border border-slate-200 bg-slate-50/70 p-4">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-white">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Employee preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-800">
                  {isAr ? "صورة الموظف" : "Employee Picture"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isAr ? "PNG أو JPG بحد أقصى 2 ميجابايت" : "PNG, JPG or WebP (max 2 MB)"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#2b58c8]" />
                    <span>{photoUrl ? (isAr ? "تغيير الصورة" : "Change Picture") : (isAr ? "رفع صورة" : "Upload Picture")}</span>
                  </button>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl("")}
                      className="rounded-xs border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                    >
                      {isAr ? "إزالة" : "Remove"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Name & Personal Identity Fields */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الرمز الوظيفي" : "Employee Code"}
                </label>
                <input
                  type="text"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الاسم الأول" : "First Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم الأب / اللقب" : "Surname"}
                </label>
                <input
                  type="text"
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم العائلة" : "Last Name"}
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الاسم الكامل (AR)" : "Full Name (AR)"}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={fullNameAr}
                  onChange={(e) => setFullNameAr(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "رقم الهوية / الإقامة" : "ID Number"}
                </label>
                <input
                  type="text"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder={isAr ? "مثال: 10xxxxxxxx" : "National ID / Iqama / Passport"}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "العنوان" : "Address"}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={isAr ? "المدينة، الحي، الشارع" : "Street, City, Country"}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "البريد الإلكتروني" : "Email"}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الجوال" : "Mobile"}
                </label>
                <input
                  type="text"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الهاتف" : "Phone"}
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    {isAr ? "القسم" : "Department"}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQuickDept((v) => !v)}
                    className="text-[11px] font-semibold text-[#2b58c8] hover:underline"
                  >
                    {showQuickDept ? (isAr ? "إلغاء" : "Cancel") : isAr ? "+ قسم جديد" : "+ Add New"}
                  </button>
                </div>
                {showQuickDept ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={quickDeptCode}
                      onChange={(e) => setQuickDeptCode(e.target.value)}
                      placeholder={isAr ? "رمز اختياري" : "Code (opt.)"}
                      className="w-24 rounded-xs border border-slate-300 px-2 py-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      value={quickDeptName}
                      onChange={(e) => setQuickDeptName(e.target.value)}
                      placeholder={isAr ? "اسم القسم" : "Department name"}
                      className="min-w-0 flex-1 rounded-xs border border-slate-300 px-2.5 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingOption || !quickDeptName.trim()}
                      onClick={() => void handleQuickAddDepartment()}
                      className="rounded-xs bg-[#2b58c8] px-2.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {isAr ? "حفظ" : "Add"}
                    </button>
                  </div>
                ) : (
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">{isAr ? "— اختر القسم —" : "— Select Department —"}</option>
                    {departmentsList.map((d) => (
                      <option key={d} value={d}>
                        {formatDepartmentWithCode(d, settingsMeta.departmentCodes)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    {isAr ? "المسمى الوظيفي" : "Job Title"}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQuickTitle((v) => !v)}
                    className="text-[11px] font-semibold text-[#2b58c8] hover:underline"
                  >
                    {showQuickTitle ? (isAr ? "إلغاء" : "Cancel") : isAr ? "+ مسمى جديد" : "+ Add New"}
                  </button>
                </div>
                {showQuickTitle ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={quickJobTitle}
                      onChange={(e) => setQuickJobTitle(e.target.value)}
                      placeholder={isAr ? "المسمى الوظيفي" : "Job title name"}
                      className="min-w-0 flex-1 rounded-xs border border-slate-300 px-2.5 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingOption || !quickJobTitle.trim()}
                      onClick={() => void handleQuickAddJobTitle()}
                      className="rounded-xs bg-[#2b58c8] px-2.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {isAr ? "حفظ" : "Add"}
                    </button>
                  </div>
                ) : (
                  <select
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">{isAr ? "— اختر المسمى —" : "— Select Job Title —"}</option>
                    {jobTitlesList.map((jt) => (
                      <option key={jt} value={jt}>
                        {jt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    {isAr ? "الدور الوظيفي" : "Employee Role"}
                  </label>
                  <Link
                    href="/employees/roles"
                    className="text-[11px] font-semibold text-[#2b58c8] hover:underline"
                  >
                    {isAr ? "إدارة الأدوار" : "Manage Roles"}
                  </Link>
                </div>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— اختر الدور —" : "— Select Role —"}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isAr && r.nameAr ? r.nameAr : r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نوع التوظيف" : "Employment Type"}
                </label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="FULL_TIME">{isAr ? "دوام كامل" : "Full Time"}</option>
                  <option value="PART_TIME">{isAr ? "دوام جزئي" : "Part Time"}</option>
                  <option value="CONTRACT">{isAr ? "عقد" : "Contract"}</option>
                  <option value="INTERN">{isAr ? "متدرب" : "Intern"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
                  <option value="ON_LEAVE">{isAr ? "في إجازة" : "On Leave"}</option>
                  <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
                  <option value="TERMINATED">{isAr ? "منتهي الخدمة" : "Terminated"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ التعيين" : "Hire Date"}
                </label>
                <input
                  type="date"
                  value={hireDate}
                  onChange={(e) => setHireDate(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الراتب الشهري" : "Salary"}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-end text-xs"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="rounded-xs border border-slate-300 bg-white px-2 py-2 text-xs"
                  >
                    {activeCurrencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Connected ERP Resources */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الخزينة الافتراضية" : "Default Treasury"}
                </label>
                <select
                  value={defaultTreasuryId}
                  onChange={(e) => setDefaultTreasuryId(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— غير محدد —" : "— None —"}</option>
                  {treasuries.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {isAr && tr.nameAr ? tr.nameAr : tr.name} ({tr.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "المستودع الافتراضي" : "Default Warehouse"}
                </label>
                <select
                  value={defaultWarehouseId}
                  onChange={(e) => setDefaultWarehouseId(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— غير محدد —" : "— None —"}</option>
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      {wh.code} · {isAr && wh.nameAr ? wh.nameAr : wh.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الفرع" : "Branch"}
                </label>
                {branches.length > 0 ? (
                  <select
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">{isAr ? "— غير محدد —" : "— Select Branch —"}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.branchName}>
                        {b.branchCode} — {b.branchName}
                        {b.city ? ` (${b.city})` : ""}
                      </option>
                    ))}
                    {branch &&
                      !branches.some((b) => b.branchName === branch) && (
                        <option value={branch}>{branch}</option>
                      )}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم المستخدم" : "System Username"}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={allowSystemAccess}
                    onChange={(e) => setAllowSystemAccess(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                  />
                  <span>
                    {isAr
                      ? "السماح بالوصول إلى النظام"
                      : "Allow System Access"}
                  </span>
                </label>
              </div>
            </div>

            {/* Bank Account Details Section */}
            <div className="space-y-3 rounded-xs border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
                <Landmark className="h-3.5 w-3.5 text-[#2b58c8]" />
                <span>{isAr ? "تفاصيل الحساب البنكي" : "Bank Account Details"}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "دولة البنك" : "Bank Country"}
                  </label>
                  <select
                    value={bankCountry}
                    onChange={(e) => setBankCountry(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {BANK_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {isAr ? c.labelAr : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم البنك" : "Bank Name"}
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder={isAr ? "مثال: مصرف الراجحي" : "e.g. Al Rajhi Bank / HDFC"}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم فرع البنك" : "Bank Branch Name"}
                  </label>
                  <input
                    type="text"
                    value={bankBranchName}
                    onChange={(e) => setBankBranchName(e.target.value)}
                    placeholder={isAr ? "مثال: فرع العليا" : "e.g. Olaya Branch"}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم صاحب الحساب" : "Account Holder Name"}
                  </label>
                  <input
                    type="text"
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم الحساب البنكي" : "Account Number"}
                  </label>
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم الآيبان (IBAN)" : "IBAN"}
                  </label>
                  <input
                    type="text"
                    value={bankIban}
                    onChange={(e) => setBankIban(e.target.value)}
                    placeholder="SA..."
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رمز سويفت (SWIFT)" : "SWIFT / BIC Code"}
                  </label>
                  <input
                    type="text"
                    value={bankSwiftCode}
                    onChange={(e) => setBankSwiftCode(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr
                      ? getRoutingCodeMeta(bankCountry).routingLabelAr
                      : getRoutingCodeMeta(bankCountry).routingLabelEn}
                  </label>
                  <input
                    type="text"
                    value={routingCode}
                    onChange={(e) => setRoutingCode(e.target.value)}
                    placeholder={getRoutingCodeMeta(bankCountry).routingPlaceholder}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "ملاحظات" : "Notes"}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xs bg-[#5cb071] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Employee Connected Profile Drawer/Modal */}
      {profileDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                {profileDetail.employee.photoUrl ? (
                  <img
                    src={profileDetail.employee.photoUrl}
                    alt={profileDetail.employee.fullName}
                    className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-lg font-bold text-slate-500">
                    {(profileDetail.employee.firstName?.[0] || "E").toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {profileDetail.employee.fullName}{" "}
                    <span className="font-mono text-xs text-slate-400">
                      ({profileDetail.employee.employeeCode})
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    {profileDetail.employee.jobTitle || "—"} ·{" "}
                    {formatDepartmentWithCode(
                      profileDetail.employee.department,
                      settingsMeta.departmentCodes
                    ) || "—"}
                  </p>
                  {profileDetail.employee.nationalId && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {isAr ? "رقم الهوية:" : "ID Number:"} {profileDetail.employee.nationalId}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileDetail(null)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <MapPin className="h-3 w-3" />
                  <span>{isAr ? "العنوان" : "Address"}</span>
                </p>
                <p className="mt-1 font-medium text-slate-800">
                  {profileDetail.employee.address || "—"}
                </p>
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <Landmark className="h-3 w-3" />
                  <span>{isAr ? "بيانات الحساب البنكي" : "Bank Account Details"}</span>
                </p>
                {profileDetail.employee.bankName || profileDetail.employee.bankIban || profileDetail.employee.bankAccountNumber ? (
                  <div className="mt-1 space-y-0.5 text-slate-800">
                    <p className="font-semibold">{profileDetail.employee.bankName || "—"}</p>
                    {profileDetail.employee.bankAccountNumber && (
                      <p className="font-mono text-[11px]">Acc: {profileDetail.employee.bankAccountNumber}</p>
                    )}
                    {profileDetail.employee.bankIban && (
                      <p className="font-mono text-[11px]">IBAN: {profileDetail.employee.bankIban}</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-slate-500">—</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-slate-400">{isAr ? "الدور" : "Role"}</p>
                <p className="mt-1 font-bold text-slate-800">
                  {profileDetail.employee.role?.name || "—"}
                </p>
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-slate-400">{isAr ? "الخزينة الافتراضية" : "Default Treasury"}</p>
                {profileDetail.employee.defaultTreasury ? (
                  <Link
                    href={`/finance/accounts/${profileDetail.employee.defaultTreasury.id}`}
                    className="mt-1 inline-flex items-center gap-1 font-bold text-[#2b58c8] hover:underline"
                  >
                    <Landmark className="h-3 w-3" />
                    {profileDetail.employee.defaultTreasury.name}
                  </Link>
                ) : (
                  <p className="mt-1 text-slate-500">—</p>
                )}
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-slate-400">{isAr ? "المستودع الافتراضي" : "Default Warehouse"}</p>
                {profileDetail.employee.defaultWarehouse ? (
                  <p className="mt-1 inline-flex items-center gap-1 font-bold text-slate-800">
                    <WarehouseIcon className="h-3 w-3 text-slate-500" />
                    {profileDetail.employee.defaultWarehouse.name}
                  </p>
                ) : (
                  <p className="mt-1 text-slate-500">—</p>
                )}
              </div>
            </div>

            {/* Assigned Fixed Assets */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-slate-700">
                {isAr ? "الأصول المعينة للموظف" : "Assigned Fixed Assets"} (
                {profileDetail.assignedAssets.length})
              </h4>
              {profileDetail.assignedAssets.length === 0 ? (
                <p className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs text-slate-400">
                  {isAr ? "لا توجد أصول معينة لهذا الموظف." : "No fixed assets assigned to this employee."}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xs border border-slate-200 text-xs">
                  {profileDetail.assignedAssets.map((a) => (
                    <div key={a.id} className="flex items-center justify-between px-3 py-2">
                      <span>
                        <strong className="font-mono">{a.assetCode}</strong> · {a.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-700">
                        {formatCurrency(a.purchaseCost, a.currency, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setProfileDetail(null)}
                className="rounded-xs border border-slate-300 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
