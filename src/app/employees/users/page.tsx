"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckSquare,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useAuth } from "@/components/AuthProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { SearchableSelect } from "@/components/SearchableSelect";
import {
  buildEmptyPermissions,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type ActionKey,
  type ModuleKey,
  type RolePermissionMatrix,
} from "@/lib/employees";

interface RoleItem {
  id: string;
  name: string;
  nameAr: string | null;
  permissions: RolePermissionMatrix;
}

interface EmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  fullNameAr: string | null;
  email: string | null;
  phone: string | null;
  roleId: string | null;
  username: string | null;
}

interface UserRow {
  id: string;
  fullName: string;
  fullNameAr: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  roleId: string | null;
  role: { id: string; name: string; nameAr: string | null } | null;
  employeeId: string | null;
  employee: { id: string; employeeCode: string; fullName: string } | null;
  permissionsOverride: RolePermissionMatrix | null;
  effectivePermissions: RolePermissionMatrix;
  language: string;
  lastLoginAt: string | null;
  createdAt: string;
}

export default function UsersAccessPage() {
  const { locale, t } = useLanguage();
  const { user: currentUser, refreshAuth } = useAuth();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [quota, setQuota] = useState<{
    usersCount: number;
    maxUsers: number;
    planName: string;
    planNameAr: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [fullName, setFullName] = useState("");
  const [fullNameAr, setFullNameAr] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [roleId, setRoleId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [useCustomOverride, setUseCustomOverride] = useState(false);
  const [customPerms, setCustomPerms] = useState<RolePermissionMatrix>(() =>
    buildEmptyPermissions(false)
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load users.");
        return;
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      setRoles(Array.isArray(data.roles) ? data.roles : []);
      setEmployees(Array.isArray(data.employees) ? data.employees : []);
      if (data.subscriptionQuota) setQuota(data.subscriptionQuota);
    } catch {
      setError("Network error while loading users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [
        u.fullName,
        u.fullNameAr ?? "",
        u.username,
        u.email ?? "",
        u.role?.name ?? "",
        u.employee?.employeeCode ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [users, search]);

  const totalPermsPossible = PERMISSION_MODULES.length * PERMISSION_ACTIONS.length;
  const countPerms = (m: RolePermissionMatrix) => {
    let n = 0;
    for (const mod of PERMISSION_MODULES) {
      for (const act of PERMISSION_ACTIONS) {
        if (m?.[mod.key]?.[act.key]) n += 1;
      }
    }
    return n;
  };

  const openAdd = () => {
    setEditingId(null);
    setEmployeeId("");
    setFullName("");
    setFullNameAr("");
    setUsername("");
    setEmail("");
    setPhone("");
    setPassword("");
    setIsSuperAdmin(false);
    const defaultRole = roles[1] ?? roles[0];
    setRoleId(defaultRole?.id ?? "");
    setIsActive(true);
    setUseCustomOverride(false);
    setCustomPerms(
      defaultRole?.permissions
        ? JSON.parse(JSON.stringify(defaultRole.permissions))
        : buildEmptyPermissions(false)
    );
    setError(null);
    setShowModal(true);
  };

  const openEdit = (u: UserRow) => {
    setEditingId(u.id);
    setEmployeeId(u.employeeId ?? "");
    setFullName(u.fullName);
    setFullNameAr(u.fullNameAr ?? "");
    setUsername(u.username);
    setEmail(u.email ?? "");
    setPhone(u.phone ?? "");
    setPassword("");
    setIsSuperAdmin(u.isSuperAdmin);
    setRoleId(u.roleId ?? "");
    setIsActive(u.isActive);
    setUseCustomOverride(Boolean(u.permissionsOverride));
    setCustomPerms(JSON.parse(JSON.stringify(u.effectivePermissions)));
    setError(null);
    setShowModal(true);
  };

  const handleEmployeePick = (empId: string) => {
    setEmployeeId(empId);
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    if (!fullName) setFullName(emp.fullName);
    if (!fullNameAr && emp.fullNameAr) setFullNameAr(emp.fullNameAr);
    if (!email && emp.email) setEmail(emp.email);
    if (!phone && emp.phone) setPhone(emp.phone);
    if (!username) {
      setUsername(
        emp.username ||
          emp.fullName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) ||
          emp.employeeCode.toLowerCase()
      );
    }
    if (emp.roleId) {
      setRoleId(emp.roleId);
      const r = roles.find((item) => item.id === emp.roleId);
      if (r && !useCustomOverride) {
        setCustomPerms(JSON.parse(JSON.stringify(r.permissions)));
      }
    }
  };

  const handleRoleChange = (nextRoleId: string) => {
    setRoleId(nextRoleId);
    const r = roles.find((item) => item.id === nextRoleId);
    if (r && !useCustomOverride) {
      setCustomPerms(JSON.parse(JSON.stringify(r.permissions)));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim()) return;
    if (!editingId && password.length < 6) {
      setError(
        isAr
          ? "كلمة المرور مطلوبة (6 أحرف على الأقل)."
          : "Password is required (min 6 characters)."
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/users/${editingId}` : "/api/users";
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        fullNameAr: fullNameAr.trim() || null,
        username: username.trim().toLowerCase(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        isSuperAdmin,
        isActive,
        roleId: roleId || null,
        employeeId: employeeId || null,
        permissionsOverride: !isSuperAdmin && useCustomOverride ? customPerms : null,
      };
      if (editingId) {
        if (password.trim()) payload.newPassword = password;
      } else {
        payload.password = password;
      }

      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save user.");
        return;
      }

      setShowModal(false);
      await loadData();
      if (editingId === currentUser?.id) {
        await refreshAuth();
      }
      setNotice(
        editingId
          ? isAr ? "تم تحديث المستخدم والصلاحيات." : "User and access permissions updated."
          : isAr ? "تم إنشاء المستخدم بنجاح." : "User account created successfully."
      );
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: UserRow) => {
    setError(null);
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not update user status.");
      return;
    }
    await loadData();
  };

  const handleDelete = async (u: UserRow) => {
    if (
      !window.confirm(
        isAr ? `حذف حساب المستخدم "${u.username}"؟` : `Delete user "@${u.username}"?`
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed to delete user.");
      return;
    }
    await loadData();
  };

  const toggleCustomPerm = (mod: ModuleKey, act: ActionKey) => {
    setCustomPerms((prev) => ({
      ...prev,
      [mod]: { ...prev[mod], [act]: !prev[mod][act] },
    }));
  };

  const linkedEmployeeIds = new Set(
    users.filter((u) => u.id !== editingId && u.employeeId).map((u) => u.employeeId!)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "المستخدمون والتحكم في الوصول" : "Users & Access Control"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إنشاء حسابات تسجيل الدخول، تعيين الأدوار الوظيفية، والتحكم في صلاحيات كل مستخدم."
              : "Create login accounts, assign system roles, grant full Super Admin control, or customize module permissions."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quota && (
            <Link
              href="/settings/subscription"
              className={`inline-flex items-center gap-1.5 rounded-xs border px-3 py-2 text-xs font-semibold ${
                quota.usersCount >= quota.maxUsers
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <span>
                {isAr ? "المقاعد:" : "Seats:"} {quota.usersCount}/{quota.maxUsers}
              </span>
              <span className="text-[#2b58c8] underline">
                {isAr ? "ترقية" : "Add Users"}
              </span>
            </Link>
          )}
          <Link
            href="/employees/roles"
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "إدارة الأدوار والصلاحيات" : "Manage Roles & Permissions"}</span>
          </Link>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
          >
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إنشاء مستخدم جديد" : "Create User"}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: isAr ? "إجمالي المستخدمين" : "Total Users", val: users.length, icon: Users },
          { label: isAr ? "الحسابات النشطة" : "Active Accounts", val: users.filter((u) => u.isActive).length, icon: UserCheck },
          { label: isAr ? "مدراء النظام" : "Super Admins", val: users.filter((u) => u.isSuperAdmin).length, icon: ShieldCheck },
          { label: isAr ? "الأدوار المتاحة" : "Available Roles", val: roles.length, icon: KeyRound },
        ].map((k, idx) => {
          const Icon = k.icon;
          return (
            <div key={idx} className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{k.label}</span>
                <Icon className="h-4 w-4 text-[#2b58c8]" />
              </div>
              <p className="mt-1.5 text-xl font-bold text-slate-900">{k.val}</p>
            </div>
          );
        })}
      </div>

      {error && !showModal && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Search */}
      <div className="flex items-center gap-3 rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            isAr
              ? "بحث بالاسم، اسم المستخدم، البريد، أو الدور..."
              : "Search by name, @username, email, or role..."
          }
          className="w-full text-xs text-slate-900 focus:outline-none"
        />
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            {isAr ? "لا يوجد مستخدمون مطابقون." : "No matching user accounts found."}
          </div>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "المستخدم" : "User"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "اسم الدخول" : "Login ID"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الدور والوصول" : "Role & Access"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الصلاحيات" : "Permissions"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => {
                const permsCount = countPerms(u.effectivePermissions);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {isAr && u.fullNameAr ? u.fullNameAr : u.fullName}
                        {u.id === currentUser?.id && (
                          <span className="ms-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            {isAr ? "أنت" : "You"}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {u.email || "—"}
                        {u.employee ? ` · ${u.employee.employeeCode}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#2b58c8]">
                      @{u.username}
                    </td>
                    <td className="px-4 py-3">
                      {u.isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
                          <ShieldCheck className="h-3 w-3" />
                          <span>{isAr ? "تحكم كامل (مدير عام)" : "Super Admin (Full Control)"}</span>
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2b58c8]">
                            {(isAr && u.role?.nameAr ? u.role.nameAr : u.role?.name) ||
                              (isAr ? "بدون دور" : "No Role")}
                          </span>
                          {u.permissionsOverride && (
                            <span className="rounded-xs bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                              {isAr ? "مخصص" : "Custom"}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-slate-700">
                      {u.isSuperAdmin ? `${totalPermsPossible}/${totalPermsPossible}` : `${permsCount}/${totalPermsPossible}`}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => void toggleActive(u)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <UserCheck className="h-3 w-3" />
                            <span>{isAr ? "نشط" : "Active"}</span>
                          </>
                        ) : (
                          <>
                            <UserX className="h-3 w-3" />
                            <span>{isAr ? "موقوف" : "Suspended"}</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="rounded-xs border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                          title={isAr ? "تعديل الصلاحيات وكلمة المرور" : "Edit User & Access"}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {u.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(u)}
                            className="rounded-xs border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            title={t.common.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل المستخدم والصلاحيات" : "Edit User Account & Permissions"
                  : isAr ? "إنشاء مستخدم جديد" : "Create New User Account"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-5">
              {error && (
                <div className="rounded-xs border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {/* Optional Link Employee */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "ربط بموظف مسجّل (اختياري)" : "Link to Employee Record (Optional)"}
                </label>
                <SearchableSelect
                  value={employeeId}
                  onChange={(val) => handleEmployeePick(val)}
                  placeholder={
                    isAr ? "— مستخدم مستقل بدون ربط موظف —" : "— Standalone User (Not Linked) —"
                  }
                  options={employees
                    .filter((emp) => !linkedEmployeeIds.has(emp.id))
                    .map((emp) => ({
                      value: emp.id,
                      label: `${emp.employeeCode} — ${isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName}`,
                      keywords: `${emp.employeeCode} ${emp.fullName} ${emp.fullNameAr ?? ""}`,
                    }))}
                  className="rounded-xs py-2 text-xs"
                />
              </div>

              <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {arabicEnabled ? (isAr ? "الاسم الكامل (EN)" : "Full Name (EN)") : "Full Name"} *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "الاسم (عربي)" : "Full Name (AR)"}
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
                    {isAr ? "اسم المستخدم للدخول" : "Login Username"} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="john.doe"
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "البريد الإلكتروني (اختياري)" : "Email (Optional)"}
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
                    {isAr ? "الجوال (اختياري)" : "Phone (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {editingId
                      ? isAr ? "كلمة مرور جديدة (اتركه فارغاً للإبقاء)" : "Reset Password (leave blank to keep)"
                      : isAr ? "كلمة المرور *" : "Password *"}
                  </label>
                  <input
                    type="password"
                    required={!editingId}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Access Control Mode */}
              <div className="space-y-3 rounded-xs border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-slate-900">
                  {isAr ? "مستوى الوصول والدور الوظيفي" : "Access Level & Role Assignment"}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xs border p-3 ${
                      isSuperAdmin
                        ? "border-purple-400 bg-purple-50/70"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="accessMode"
                      checked={isSuperAdmin}
                      onChange={() => setIsSuperAdmin(true)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {isAr ? "تحكم كامل (مدير عام)" : "Full Control (Super Admin)"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isAr
                          ? "وصول غير مقيد لجميع الوحدات والمستخدمين والإعدادات."
                          : "Unrestricted full access to every module, users, roles, and settings."}
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xs border p-3 ${
                      !isSuperAdmin
                        ? "border-[#2b58c8] bg-blue-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="accessMode"
                      checked={!isSuperAdmin}
                      onChange={() => setIsSuperAdmin(false)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {isAr ? "صلاحيات حسب الدور الوظيفي" : "Role-Based Access"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isAr
                          ? "التحكم في الوحدات والإجراءات المسموحة عبر الدور أو التخصيص الفردي."
                          : "Restrict access to specific modules & actions by assigned role or custom matrix."}
                      </p>
                    </div>
                  </label>
                </div>

                {!isSuperAdmin && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          {isAr ? "اختر الدور" : "Assigned Role"}
                        </label>
                        <select
                          value={roleId}
                          onChange={(e) => handleRoleChange(e.target.value)}
                          className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                        >
                          <option value="">{isAr ? "— اختر دوراً —" : "— Select Role —"}</option>
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {isAr && r.nameAr ? r.nameAr : r.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-end pb-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={useCustomOverride}
                            onChange={(e) => setUseCustomOverride(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                          />
                          <span>
                            {isAr
                              ? "تخصيص صلاحيات إضافية لهذا المستخدم"
                              : "Customize per-user permissions override"}
                          </span>
                        </label>
                      </div>
                    </div>

                    {useCustomOverride && (
                      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                              <th className="px-3 py-2 text-start">
                                {isAr ? "الوحدة" : "Module"}
                              </th>
                              {PERMISSION_ACTIONS.map((a) => (
                                <th key={a.key} className="px-2 py-2 text-center">
                                  {isAr ? a.labelAr : a.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {PERMISSION_MODULES.map((m) => (
                              <tr key={m.key}>
                                <td className="px-3 py-2 font-medium text-slate-800">
                                  {isAr ? m.labelAr : m.label}
                                </td>
                                {PERMISSION_ACTIONS.map((a) => (
                                  <td key={a.key} className="px-2 py-2 text-center">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(customPerms[m.key]?.[a.key])}
                                      onChange={() => toggleCustomPerm(m.key, a.key)}
                                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#2b58c8]"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  {isAr ? "حساب نشط (مسموح بتسجيل الدخول)" : "Account Active (Allow Sign In)"}
                </span>
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xs border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5" />
                  )}
                  <span>{editingId ? t.common.save : isAr ? "إنشاء المستخدم" : "Create User"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
