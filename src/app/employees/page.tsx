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
import { getCountryFormMeta } from "@/lib/countries";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import {
  EMPTY_KIDS,
  formatDepartmentWithCode,
  type EmployeeChildDetail,
  type EmployeeProfileExtra,
} from "@/lib/employees";
import { BANK_COUNTRIES, getRoutingCodeMeta } from "@/lib/hr-payroll";
import { readWorkspaceCountryProfile } from "@/lib/country-presets";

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
  profileExtra?: EmployeeProfileExtra;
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
  const { activeCurrencies, workspace, arabicEnabled, countryProfile } = useWorkspace();
  const orgMeta = getCountryFormMeta(countryProfile.code);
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
  const [currency, setCurrency] = useState(defaultCurrency);
  const [passportNumber, setPassportNumber] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE">("");
  const [maritalStatus, setMaritalStatus] = useState<"SINGLE" | "MARRIED">("SINGLE");
  const [permanentAddress, setPermanentAddress] = useState("");
  const [permanentCity, setPermanentCity] = useState("");
  const [permanentState, setPermanentState] = useState("");
  const [permanentZipCode, setPermanentZipCode] = useState("");
  const [permanentContact1, setPermanentContact1] = useState("");
  const [permanentContact2, setPermanentContact2] = useState("");
  const [basicSalary, setBasicSalary] = useState("0");
  const [housingAllowance, setHousingAllowance] = useState("0");
  const [travelAllowance, setTravelAllowance] = useState("0");
  const [otherAllowances, setOtherAllowances] = useState("0");
  const [showFamilyDetails, setShowFamilyDetails] = useState(true);
  const [spouseName, setSpouseName] = useState("");
  const [spouseDob, setSpouseDob] = useState("");
  const [spouseMobile, setSpouseMobile] = useState("");
  const [kids, setKids] = useState<EmployeeChildDetail[]>(() =>
    EMPTY_KIDS.map((k) => ({ ...k }))
  );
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
    setCurrency(settingsMeta.defaultCurrency || defaultCurrency);
    setPassportNumber("");
    setFatherName("");
    setDateOfBirth("");
    setGender("");
    setMaritalStatus("SINGLE");
    setPermanentAddress("");
    setPermanentCity("");
    setPermanentState("");
    setPermanentZipCode("");
    setPermanentContact1("");
    setPermanentContact2("");
    setBasicSalary("0");
    setHousingAllowance("0");
    setTravelAllowance("0");
    setOtherAllowances("0");
    setShowFamilyDetails(true);
    setSpouseName("");
    setSpouseDob("");
    setSpouseMobile("");
    setKids(EMPTY_KIDS.map((k) => ({ ...k })));
    setRoleId(settingsMeta.defaultRoleId || roles[0]?.id || "");
    setDefaultTreasuryId(treasuries[0]?.id ?? "");
    setDefaultWarehouseId(warehouses[0]?.id ?? "");
    setNationalId("");
    setAddress("");
    setBankName("");
    setBankCountry(
      countryProfile.code ||
        readWorkspaceCountryProfile(workspace.systemSettings, workspace.defaultCurrency).code
    );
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
    const px = emp.profileExtra;
    const rawCompSum =
      (px?.basicSalary ?? 0) +
      (px?.housingAllowance ?? 0) +
      (px?.travelAllowance ?? 0) +
      (px?.otherAllowances ?? 0);
    const fallbackBasic = rawCompSum === 0 && Number(emp.salary || 0) > 0
      ? Number(emp.salary)
      : (px?.basicSalary ?? 0);
    setPassportNumber(px?.passportNumber ?? "");
    setFatherName(px?.fatherName ?? "");
    setDateOfBirth(px?.dateOfBirth ?? "");
    setGender(px?.gender ?? "");
    setMaritalStatus(px?.maritalStatus === "MARRIED" ? "MARRIED" : "SINGLE");
    setPermanentAddress(px?.permanentAddress ?? "");
    setPermanentCity(px?.permanentCity ?? "");
    setPermanentState(px?.permanentState ?? "");
    setPermanentZipCode(px?.permanentZipCode ?? "");
    setPermanentContact1(px?.permanentContact1 ?? "");
    setPermanentContact2(px?.permanentContact2 ?? "");
    setBasicSalary(String(fallbackBasic));
    setHousingAllowance(String(px?.housingAllowance ?? 0));
    setTravelAllowance(String(px?.travelAllowance ?? 0));
    setOtherAllowances(String(px?.otherAllowances ?? 0));
    setShowFamilyDetails(true);
    setSpouseName(px?.spouseName ?? "");
    setSpouseDob(px?.spouseDob ?? "");
    setSpouseMobile(px?.spouseMobile ?? "");
    setKids(
      [0, 1, 2].map((idx) => ({
        name: px?.kids?.[idx]?.name ?? "",
        dob: px?.kids?.[idx]?.dob ?? "",
        gender: px?.kids?.[idx]?.gender ?? "",
      }))
    );
    setCurrency(emp.currency || defaultCurrency);
    setRoleId(emp.roleId ?? "");
    setDefaultTreasuryId(emp.defaultTreasuryId ?? "");
    setDefaultWarehouseId(emp.defaultWarehouseId ?? "");
    setNationalId(emp.nationalId ?? "");
    setAddress(emp.address ?? "");
    setBankName(emp.bankName ?? "");
    setBankCountry(emp.bankCountry || countryProfile.code || "SA");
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

  const calculatedTotalPackage = useMemo(() => {
    const basic = Math.max(0, Number(basicSalary) || 0);
    const housing = Math.max(0, Number(housingAllowance) || 0);
    const travel = Math.max(0, Number(travelAllowance) || 0);
    const other = Math.max(0, Number(otherAllowances) || 0);
    return Math.round((basic + housing + travel + other) * 100) / 100;
  }, [basicSalary, housingAllowance, travelAllowance, otherAllowances]);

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
      const cleanNum = (val: string) =>
        Math.round(Math.max(0, Number(val) || 0) * 100) / 100;
      const profileExtra: EmployeeProfileExtra = {
        passportNumber: passportNumber.trim(),
        fatherName: fatherName.trim(),
        dateOfBirth,
        gender,
        maritalStatus,
        permanentAddress: permanentAddress.trim(),
        permanentCity: permanentCity.trim(),
        permanentState: permanentState.trim(),
        permanentZipCode: permanentZipCode.trim(),
        permanentContact1: permanentContact1.trim(),
        permanentContact2: permanentContact2.trim(),
        basicSalary: cleanNum(basicSalary),
        housingAllowance: cleanNum(housingAllowance),
        travelAllowance: cleanNum(travelAllowance),
        otherAllowances: cleanNum(otherAllowances),
        spouseName: maritalStatus === "MARRIED" ? spouseName.trim() : "",
        spouseDob: maritalStatus === "MARRIED" ? spouseDob : "",
        spouseMobile: maritalStatus === "MARRIED" ? spouseMobile.trim() : "",
        kids:
          maritalStatus === "MARRIED"
            ? kids.map((k) => ({
                name: k.name.trim(),
                dob: k.dob,
                gender: k.gender,
              }))
            : EMPTY_KIDS.map((k) => ({ ...k })),
      };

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
        salary: calculatedTotalPackage,
        currency,
        profileExtra,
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
      "Father Name",
      "Date of Birth",
      "Gender",
      "Marital Status",
      "ID Number",
      "Passport No.",
      "Current Address",
      "Permanent Address",
      "Permanent City",
      "Permanent State",
      "Zip / PIN",
      "Permanent Contact 1",
      "Permanent Contact 2",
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
      "Basic Salary",
      "Housing Allowance",
      "Travelling Allowance",
      "Other Allowances",
      "Total Package",
      "Currency",
      "Spouse Name",
      "Status",
    ];
    const rows = filtered.map((e) => [
      e.employeeCode,
      e.firstName,
      e.surname ?? "",
      e.lastName ?? "",
      e.fullName,
      e.profileExtra?.fatherName ?? "",
      e.profileExtra?.dateOfBirth ?? "",
      e.profileExtra?.gender ?? "",
      e.profileExtra?.maritalStatus ?? "SINGLE",
      e.nationalId ?? "",
      e.profileExtra?.passportNumber ?? "",
      e.address ?? "",
      e.profileExtra?.permanentAddress ?? "",
      e.profileExtra?.permanentCity ?? "",
      e.profileExtra?.permanentState ?? "",
      e.profileExtra?.permanentZipCode ?? "",
      e.profileExtra?.permanentContact1 ?? "",
      e.profileExtra?.permanentContact2 ?? "",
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
      String((e.profileExtra?.basicSalary ?? Number(e.salary || 0)).toFixed(2)),
      String((e.profileExtra?.housingAllowance ?? 0).toFixed(2)),
      String((e.profileExtra?.travelAllowance ?? 0).toFixed(2)),
      String((e.profileExtra?.otherAllowances ?? 0).toFixed(2)),
      String(Number(e.salary || 0).toFixed(2)),
      e.currency,
      e.profileExtra?.spouseName ?? "",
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
            className="max-h-[92vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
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

            <div className={`grid grid-cols-1 gap-4 ${arabicEnabled ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
              {arabicEnabled && (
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
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم الأب" : "Father Name"}
                </label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? orgMeta.personalIdLabelAr : orgMeta.personalIdLabel}
                </label>
                <input
                  type="text"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder={orgMeta.personalIdPlaceholder}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "رقم الجواز" : "Passport No."}
                </label>
                <input
                  type="text"
                  value={passportNumber}
                  onChange={(e) => setPassportNumber(e.target.value)}
                  placeholder={isAr ? "رقم جواز السفر" : "Passport No."}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ الميلاد" : "Date of Birth"}
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الجنس" : "Gender"}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "" | "MALE" | "FEMALE")}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— اختر —" : "— Select —"}</option>
                  <option value="MALE">{isAr ? "ذكر" : "Male"}</option>
                  <option value="FEMALE">{isAr ? "أنثى" : "Female"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الحالة الاجتماعية" : "Marital Status"}
                </label>
                <select
                  value={maritalStatus}
                  onChange={(e) =>
                    setMaritalStatus(e.target.value === "MARRIED" ? "MARRIED" : "SINGLE")
                  }
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="SINGLE">{isAr ? "أعزب / عزباء" : "Single"}</option>
                  <option value="MARRIED">{isAr ? "متزوج / متزوجة" : "Married"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "العنوان الحالي" : "Current Address"}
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

            {/* Permanent Address Section */}
            <div className="space-y-3 rounded-xs border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-[#2b58c8]" />
                <span>{isAr ? "العنوان الدائم" : "Permanent Address Details"}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "العنوان الدائم" : "Permanent Address"}
                  </label>
                  <input
                    type="text"
                    value={permanentAddress}
                    onChange={(e) => setPermanentAddress(e.target.value)}
                    placeholder={isAr ? "رقم المنزل، الشارع، المنطقة" : "House No., Street, Locality"}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "المدينة" : "City"}
                  </label>
                  <input
                    type="text"
                    value={permanentCity}
                    onChange={(e) => setPermanentCity(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الولاية / المنطقة" : "State / Province"}
                  </label>
                  <input
                    type="text"
                    value={permanentState}
                    onChange={(e) => setPermanentState(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الرمز البريدي / PIN" : "Zip Code / PIN"}
                  </label>
                  <input
                    type="text"
                    value={permanentZipCode}
                    onChange={(e) => setPermanentZipCode(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم التواصل الدائم 1" : "Contact Number 1 (Permanent)"}
                  </label>
                  <input
                    type="text"
                    value={permanentContact1}
                    onChange={(e) => setPermanentContact1(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم التواصل الدائم 2" : "Contact Number 2 (Permanent)"}
                  </label>
                  <input
                    type="text"
                    value={permanentContact2}
                    onChange={(e) => setPermanentContact2(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Family Details (Shown when Married) */}
            {maritalStatus === "MARRIED" && (
              <div className="space-y-3 rounded-xs border border-blue-200 bg-blue-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase text-blue-900">
                    <Users className="h-3.5 w-3.5 text-[#2b58c8]" />
                    <span>{isAr ? "بيانات العائلة (للمتزوجين)" : "Family Details (Married)"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFamilyDetails((v) => !v)}
                    className="text-xs font-semibold text-[#2b58c8] hover:underline"
                  >
                    {showFamilyDetails
                      ? isAr
                        ? "إخفاء"
                        : "Hide"
                      : isAr
                        ? "+ إضافة بيانات العائلة"
                        : "+ Add Family Details"}
                  </button>
                </div>
                {showFamilyDetails && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          {isAr ? "اسم الزوج / الزوجة" : "Spouse Name"}
                        </label>
                        <input
                          type="text"
                          value={spouseName}
                          onChange={(e) => setSpouseName(e.target.value)}
                          className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          {isAr ? "تاريخ ميلاد الزوج/الزوجة" : "Spouse Date of Birth"}
                        </label>
                        <input
                          type="date"
                          value={spouseDob}
                          onChange={(e) => setSpouseDob(e.target.value)}
                          className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          {isAr ? "رقم جوال الزوج/الزوجة" : "Spouse Mobile Number"}
                        </label>
                        <input
                          type="text"
                          value={spouseMobile}
                          onChange={(e) => setSpouseMobile(e.target.value)}
                          className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-blue-200/80 pt-3">
                      <p className="text-[11px] font-bold uppercase text-slate-700">
                        {isAr ? "بيانات الأبناء (حتى 3 أبناء)" : "Kids Details (Up to 3 Children)"}
                      </p>
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 gap-2 rounded-xs border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-center"
                        >
                          <div className="sm:col-span-2 text-xs font-bold text-slate-500">
                            {isAr ? `الطفل ${idx + 1}` : `Kid ${idx + 1}`}
                          </div>
                          <div className="sm:col-span-4">
                            <input
                              type="text"
                              value={kids[idx]?.name ?? ""}
                              onChange={(e) =>
                                setKids((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, name: e.target.value } : row
                                  )
                                )
                              }
                              placeholder={isAr ? "الاسم" : "Child Name"}
                              className="w-full rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="date"
                              value={kids[idx]?.dob ?? ""}
                              onChange={(e) =>
                                setKids((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, dob: e.target.value } : row
                                  )
                                )
                              }
                              className="w-full rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <select
                              value={kids[idx]?.gender ?? ""}
                              onChange={(e) =>
                                setKids((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, gender: e.target.value } : row
                                  )
                                )
                              }
                              className="w-full rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="">{isAr ? "الجنس (اختياري)" : "Gender (Opt.)"}</option>
                              <option value="MALE">{isAr ? "ذكر" : "Male"}</option>
                              <option value="FEMALE">{isAr ? "أنثى" : "Female"}</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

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
                  <SearchableSelect
                    value={department}
                    onChange={(val) => setDepartment(val)}
                    placeholder={isAr ? "— اختر القسم —" : "— Select Department —"}
                    options={departmentsList.map((d) => ({
                      value: d,
                      label: formatDepartmentWithCode(d, settingsMeta.departmentCodes),
                      keywords: `${d} ${settingsMeta.departmentCodes?.[d] ?? ""}`,
                    }))}
                    className="rounded-xs py-2 text-xs"
                  />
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
                  <SearchableSelect
                    value={jobTitle}
                    onChange={(val) => setJobTitle(val)}
                    placeholder={isAr ? "— اختر المسمى —" : "— Select Job Title —"}
                    options={jobTitlesList.map((jt) => ({
                      value: jt,
                      label: jt,
                    }))}
                    className="rounded-xs py-2 text-xs"
                  />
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
                <SearchableSelect
                  value={roleId}
                  onChange={(val) => setRoleId(val)}
                  placeholder={isAr ? "— اختر الدور —" : "— Select Role —"}
                  options={roles.map((r) => ({
                    value: r.id,
                    label: isAr && r.nameAr ? r.nameAr : r.name,
                    keywords: `${r.name} ${r.nameAr ?? ""}`,
                  }))}
                  className="rounded-xs py-2 text-xs"
                />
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
                  {isAr ? "عملة الراتب" : "Salary Currency"}
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {activeCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>

              {/* Connected ERP Resources */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الخزينة الافتراضية" : "Default Treasury"}
                </label>
                <SearchableSelect
                  value={defaultTreasuryId}
                  onChange={(val) => setDefaultTreasuryId(val)}
                  placeholder={isAr ? "— غير محدد —" : "— None —"}
                  options={treasuries.map((tr) => ({
                    value: tr.id,
                    label: `${isAr && tr.nameAr ? tr.nameAr : tr.name} (${tr.currency})`,
                    keywords: `${tr.name} ${tr.nameAr ?? ""} ${tr.currency}`,
                  }))}
                  className="rounded-xs py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "المستودع الافتراضي" : "Default Warehouse"}
                </label>
                <SearchableSelect
                  value={defaultWarehouseId}
                  onChange={(val) => setDefaultWarehouseId(val)}
                  placeholder={isAr ? "— غير محدد —" : "— None —"}
                  options={warehouses.map((wh) => ({
                    value: wh.id,
                    label: `${wh.code} · ${isAr && wh.nameAr ? wh.nameAr : wh.name}`,
                    keywords: `${wh.code} ${wh.name} ${wh.nameAr ?? ""}`,
                  }))}
                  className="rounded-xs py-2 text-xs"
                />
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

            {/* Salary & Allowances Compensation Section */}
            <div className="space-y-3 rounded-xs border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-emerald-900">
                  {isAr ? "تفاصيل الراتب والبدلات" : "Salary & Allowances Package"}
                </span>
                <div className="rounded-xs border border-emerald-300 bg-white px-3 py-1 text-xs font-bold text-emerald-800">
                  {isAr ? "إجمالي الباقة:" : "Total Package:"}{" "}
                  <span className="font-mono">
                    {formatCurrency(calculatedTotalPackage, currency, locale)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الراتب الأساسي" : "Basic Salary"}
                  </label>
                  <AmountInput
                    value={basicSalary}
                    onChange={(e) => setBasicSalary(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "بدل السكن" : "Housing Allowance"}
                  </label>
                  <AmountInput
                    value={housingAllowance}
                    onChange={(e) => setHousingAllowance(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "بدل النقل / السفر" : "Travelling Allowance"}
                  </label>
                  <AmountInput
                    value={travelAllowance}
                    onChange={(e) => setTravelAllowance(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "بدلات أخرى" : "Other Allowances"}
                  </label>
                  <AmountInput
                    value={otherAllowances}
                    onChange={(e) => setOtherAllowances(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-emerald-800">
                    {isAr ? "الإجمالي المحسوب" : "Total Package"}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatCurrency(calculatedTotalPackage, currency, locale)}
                    className="w-full rounded-xs border border-emerald-300 bg-emerald-100/70 px-3 py-2 text-end text-xs font-bold font-mono text-emerald-900"
                  />
                </div>
              </div>
            </div>

            {/* Bank Account Details Section */}
            <div className="space-y-3 rounded-xs border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
                <Landmark className="h-3.5 w-3.5 text-[#2b58c8]" />
                <span>{isAr ? "تفاصيل الحساب البنكي" : "Bank Account Details"}</span>
              </div>
              {(() => {
                const bankMeta = getCountryFormMeta(bankCountry).bank;
                return (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "دولة البنك" : "Bank Country"}
                      </label>
                      <SearchableSelect
                        value={bankCountry}
                        onChange={(val) => setBankCountry(val)}
                        placeholder={isAr ? "اختر الدولة..." : "Select bank country..."}
                        options={BANK_COUNTRIES.map((c) => ({
                          value: c.code,
                          label: isAr ? c.labelAr : c.labelEn,
                          keywords: `${c.code} ${c.labelEn} ${c.labelAr} ${c.defaultCurrency}`,
                        }))}
                        className="rounded-xs py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "اسم البنك" : "Bank Name"}
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder={bankMeta.bankNamePlaceholder}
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
                        placeholder={bankMeta.branchPlaceholder}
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
                        {isAr ? bankMeta.ibanLabelAr : bankMeta.ibanLabelEn}
                      </label>
                      <input
                        type="text"
                        value={bankIban}
                        onChange={(e) => setBankIban(e.target.value)}
                        placeholder={bankMeta.ibanPlaceholder}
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
                        placeholder={bankMeta.swiftPlaceholder}
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? bankMeta.routingLabelAr : bankMeta.routingLabelEn}
                      </label>
                      <input
                        type="text"
                        value={routingCode}
                        onChange={(e) => setRoutingCode(e.target.value)}
                        placeholder={bankMeta.routingPlaceholder}
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                );
              })()}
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
                  {profileDetail.employee.profileExtra?.passportNumber && (
                    <p className="font-mono text-[11px] text-slate-500">
                      {isAr ? "رقم الجواز:" : "Passport No.:"}{" "}
                      {profileDetail.employee.profileExtra.passportNumber}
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

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-slate-400">{isAr ? "اسم الأب" : "Father Name"}</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {profileDetail.employee.profileExtra?.fatherName || "—"}
                </p>
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-slate-400">{isAr ? "تاريخ الميلاد" : "Date of Birth"}</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-800">
                  {profileDetail.employee.profileExtra?.dateOfBirth || "—"}
                </p>
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-slate-400">{isAr ? "الجنس" : "Gender"}</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {profileDetail.employee.profileExtra?.gender || "—"}
                </p>
              </div>
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-slate-400">{isAr ? "الحالة الاجتماعية" : "Marital Status"}</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {profileDetail.employee.profileExtra?.maritalStatus || "SINGLE"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xs border border-slate-200 bg-slate-50 p-3">
                <p className="flex items-center gap-1 text-slate-400">
                  <MapPin className="h-3 w-3" />
                  <span>{isAr ? "العنوان الدائم والحالي" : "Addresses & Contacts"}</span>
                </p>
                <p className="mt-1 font-medium text-slate-800">
                  {profileDetail.employee.address || "—"}
                </p>
                {(profileDetail.employee.profileExtra?.permanentAddress ||
                  profileDetail.employee.profileExtra?.permanentCity) && (
                  <div className="mt-1.5 border-t border-slate-200 pt-1.5 text-[11px] text-slate-600">
                    <p className="font-semibold text-slate-700">
                      {isAr ? "العنوان الدائم:" : "Permanent:"}{" "}
                      {[
                        profileDetail.employee.profileExtra.permanentAddress,
                        profileDetail.employee.profileExtra.permanentCity,
                        profileDetail.employee.profileExtra.permanentState,
                        profileDetail.employee.profileExtra.permanentZipCode,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {(profileDetail.employee.profileExtra.permanentContact1 ||
                      profileDetail.employee.profileExtra.permanentContact2) && (
                      <p className="mt-0.5 font-mono">
                        {[
                          profileDetail.employee.profileExtra.permanentContact1,
                          profileDetail.employee.profileExtra.permanentContact2,
                        ]
                          .filter(Boolean)
                          .join(" / ")}
                      </p>
                    )}
                  </div>
                )}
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

            <div className="rounded-xs border border-emerald-200 bg-emerald-50/40 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-900">
                  {isAr ? "تفاصيل باقة الراتب" : "Salary Package Breakdown"}
                </span>
                <span className="font-mono font-bold text-emerald-800">
                  {formatCurrency(profileDetail.employee.salary, profileDetail.employee.currency, locale)}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                <div>
                  <span className="text-slate-500">{isAr ? "الأساسي:" : "Basic:"}</span>{" "}
                  <strong className="font-mono">
                    {formatCurrency(profileDetail.employee.profileExtra?.basicSalary ?? Number(profileDetail.employee.salary || 0), profileDetail.employee.currency, locale)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{isAr ? "السكن:" : "Housing:"}</span>{" "}
                  <strong className="font-mono">
                    {formatCurrency(profileDetail.employee.profileExtra?.housingAllowance ?? 0, profileDetail.employee.currency, locale)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{isAr ? "النقل/السفر:" : "Travel:"}</span>{" "}
                  <strong className="font-mono">
                    {formatCurrency(profileDetail.employee.profileExtra?.travelAllowance ?? 0, profileDetail.employee.currency, locale)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{isAr ? "أخرى:" : "Other:"}</span>{" "}
                  <strong className="font-mono">
                    {formatCurrency(profileDetail.employee.profileExtra?.otherAllowances ?? 0, profileDetail.employee.currency, locale)}
                  </strong>
                </div>
              </div>
            </div>

            {profileDetail.employee.profileExtra?.maritalStatus === "MARRIED" && (
              <div className="rounded-xs border border-blue-200 bg-blue-50/40 p-3 text-xs">
                <p className="font-bold text-blue-900">
                  {isAr ? "بيانات العائلة" : "Family Details"}
                </p>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px]">
                  <div>
                    <span className="text-slate-500">{isAr ? "الزوج/الزوجة:" : "Spouse:"}</span>{" "}
                    <strong>{profileDetail.employee.profileExtra.spouseName || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{isAr ? "تاريخ الميلاد:" : "DOB:"}</span>{" "}
                    <strong className="font-mono">{profileDetail.employee.profileExtra.spouseDob || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">{isAr ? "الجوال:" : "Mobile:"}</span>{" "}
                    <strong className="font-mono">{profileDetail.employee.profileExtra.spouseMobile || "—"}</strong>
                  </div>
                </div>
                {profileDetail.employee.profileExtra.kids.some((k) => k.name.trim()) && (
                  <div className="mt-2 border-t border-blue-200/70 pt-2 text-[11px] space-y-1">
                    {profileDetail.employee.profileExtra.kids
                      .filter((k) => k.name.trim())
                      .map((k, idx) => (
                        <div key={idx} className="flex flex-wrap gap-3">
                          <span className="font-semibold text-slate-700">
                            {isAr ? `الطفل ${idx + 1}:` : `Kid ${idx + 1}:`} {k.name}
                          </span>
                          {k.dob && <span className="font-mono text-slate-500">DOB: {k.dob}</span>}
                          {k.gender && <span className="text-slate-500">{k.gender}</span>}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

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
