"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  X,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Loader2,
  FileText,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

type PermissionScope =
  | "EVERYONE"
  | "SPECIFIC_EMPLOYEES"
  | "ADMIN_ONLY"
  | "NOBODY";

interface PermissionRule {
  scope: PermissionScope;
  employees: string[];
}

interface PermissionsConfig {
  add: PermissionRule;
  update: PermissionRule;
  view: PermissionRule;
  delete: PermissionRule;
}

interface RelatedFormRecord {
  id: string;
  name: string;
  formKey: string;
  description: string | null;
  isActive: boolean;
  permissions: Partial<PermissionsConfig> | null;
}

const DEFAULT_PERMISSIONS: PermissionsConfig = {
  add: { scope: "EVERYONE", employees: [] },
  update: { scope: "EVERYONE", employees: [] },
  view: { scope: "EVERYONE", employees: [] },
  delete: { scope: "EVERYONE", employees: [] },
};

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

function normalizePermissions(
  raw?: Partial<PermissionsConfig> | null
): PermissionsConfig {
  return {
    add: raw?.add ?? { ...DEFAULT_PERMISSIONS.add },
    update: raw?.update ?? { ...DEFAULT_PERMISSIONS.update },
    view: raw?.view ?? { ...DEFAULT_PERMISSIONS.view },
    delete: raw?.delete ?? { ...DEFAULT_PERMISSIONS.delete },
  };
}

export default function SupplierRelatedFormsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [forms, setForms] = useState<RelatedFormRecord[]>([]);
  const [usersList, setUsersList] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"FORM" | "LIST">("FORM");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [formKey, setFormKey] = useState("");
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<PermissionsConfig>(
    normalizePermissions(null)
  );
  const [employeeInput, setEmployeeInput] = useState<Record<string, string>>(
    {}
  );

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadForms = useCallback(async (keepMode = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/settings/supplier-related-forms", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load supplier related forms.");
        return;
      }
      const list: RelatedFormRecord[] = Array.isArray(json.data)
        ? json.data
        : [];
      setForms(list);
      // Load unified users list across all tabs (until Users module is added)
      try {
        const uRes = await fetch("/api/users/options", { cache: "no-store" });
        if (uRes.ok) {
          const uJson = await uRes.json();
          if (Array.isArray(uJson.users)) {
            setUsersList(uJson.users);
          }
        }
      } catch {
        // ignore optional users fetch
      }
      if (!keepMode) {
        setMode("FORM");
      }
    } catch {
      setError("Network error while loading supplier related forms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadForms();
  }, [loadForms]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const resetEditor = () => {
    setEditingId(null);
    setName("");
    setFormKey("");
    setKeyManuallyEdited(false);
    setIsActive(true);
    setDescription("");
    setPermissions(normalizePermissions(null));
    setEmployeeInput({});
    setError(null);
  };

  const openEditForm = (form: RelatedFormRecord) => {
    setEditingId(form.id);
    setName(form.name);
    setFormKey(form.formKey || slugifyKey(form.name));
    setKeyManuallyEdited(true);
    setIsActive(Boolean(form.isActive));
    setDescription(form.description ?? "");
    setPermissions(normalizePermissions(form.permissions));
    setEmployeeInput({});
    setError(null);
    setMode("FORM");
  };

  const updatePermissionScope = (
    action: keyof PermissionsConfig,
    scope: PermissionScope
  ) => {
    setPermissions((prev) => ({
      ...prev,
      [action]: {
        scope,
        employees: scope === "SPECIFIC_EMPLOYEES" ? prev[action].employees : [],
      },
    }));
  };

  const toggleEmployee = (action: keyof PermissionsConfig, emp: string) => {
    const trimmed = emp.trim();
    if (!trimmed) return;
    setPermissions((prev) => {
      const current = prev[action].employees;
      const next = current.includes(trimmed)
        ? current.filter((e) => e !== trimmed)
        : [...current, trimmed];
      return { ...prev, [action]: { ...prev[action], employees: next } };
    });
  };

  const persistList = async (next: RelatedFormRecord[]) => {
    const res = await fetch("/api/purchases/settings/supplier-related-forms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: next }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || "Failed to save related forms.");
    }
    setForms(next);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError(isAr ? "يرجى إدخال اسم النموذج." : "Name is required.");
      return;
    }
    const finalKey = formKey.trim() || slugifyKey(name);
    if (!finalKey) {
      setError(isAr ? "يرجى إدخال مفتاح النموذج." : "Key is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const record: RelatedFormRecord = {
        id: editingId ?? `srf-${Date.now()}`,
        name: name.trim(),
        formKey: finalKey,
        isActive,
        description: description.trim() || null,
        permissions,
      };
      const next = editingId
        ? forms.map((f) => (f.id === editingId ? record : f))
        : [record, ...forms];
      await persistList(next);
      resetEditor();
      setMode("LIST");
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث النموذج بنجاح."
            : "Supplier related form updated."
          : isAr
            ? "تم حفظ النموذج بنجاح."
            : "Supplier related form saved."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save form.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا النموذج؟" : "Delete this related form?"
      )
    ) {
      return;
    }
    try {
      const next = forms.filter((f) => f.id !== id);
      await persistList(next);
      showNotice(isAr ? "تم حذف النموذج." : "Related form deleted.");
    } catch {
      setError("Failed to delete form.");
    }
  };

  const scopeLabels: Record<PermissionScope, string> = {
    EVERYONE: isAr ? "الجميع" : "Everyone",
    SPECIFIC_EMPLOYEES: isAr ? "موظفون محددون..." : "Specific Employees",
    ADMIN_ONLY: isAr ? "المدير فقط" : "Admin Only",
    NOBODY: isAr ? "لا أحد" : "Nobody",
  };

  const permissionRows: Array<{
    key: keyof PermissionsConfig;
    label: string;
  }> = [
      { key: "add", label: isAr ? "إضافة سجل" : "Add Record" },
      { key: "update", label: isAr ? "تعديل سجل" : "Update Record" },
      { key: "view", label: isAr ? "عرض سجل" : "View Record" },
      { key: "delete", label: isAr ? "حذف سجل" : "Delete Record" },
    ];

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/purchases/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr
                ? "العودة لإعدادات المشتريات"
                : "Back to Purchase Settings"}
            </span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "النماذج المرتبطة بالمورد" : "Supplier Related Forms"}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {mode === "FORM" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  resetEditor();
                  if (forms.length > 0) setMode("LIST");
                }}
                className="inline-flex items-center gap-1.5 rounded-xs bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
                <span>{t.common.cancel}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{saving ? t.common.saving : t.common.save}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                resetEditor();
                setMode("FORM");
              }}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>{isAr ? "نموذج جديد" : "New Form"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {notice && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t.common.loading}</span>
            </div>
          ) : mode === "LIST" ? (
            <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {isAr ? "النماذج المحفوظة" : "Saved Related Forms"}
                </h2>
              </div>
              {forms.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                  {isAr ? "لا توجد نماذج بعد." : "No related forms created yet."}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {forms.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50/70"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {f.name}
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                            {f.formKey || slugifyKey(f.name)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${f.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                              }`}
                          >
                            {f.isActive ? t.common.active : t.common.inactive}
                          </span>
                        </div>
                        {f.description && (
                          <p className="mt-1 text-xs text-slate-500">
                            {f.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(f)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title={t.common.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(f.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                          title={t.common.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Card 1: Local Entity Information matching screenshot */}
              <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-6 py-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr
                      ? "معلومات الكيان المحلي"
                      : "Local Entity Information"}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {isAr ? "الاسم" : "Name"}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setName(val);
                        if (!keyManuallyEdited) {
                          setFormKey(slugifyKey(val));
                        }
                      }}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {isAr ? "المفتاح" : "Key"}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formKey}
                      onChange={(e) => {
                        setKeyManuallyEdited(true);
                        setFormKey(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9_]+/g, "_")
                        );
                      }}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {isAr ? "الحالة" : "Status"}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={isActive ? "ACTIVE" : "INACTIVE"}
                      onChange={(e) => setIsActive(e.target.value === "ACTIVE")}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="ACTIVE">{t.common.active}</option>
                      <option value="INACTIVE">{t.common.inactive}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {isAr ? "الوصف" : "Description"}
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Permissions matching screenshot */}
              <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-6 py-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr ? "الصلاحيات" : "Permissions"}
                  </h2>
                </div>
                <div className="space-y-5 p-6">
                  {permissionRows.map((row) => {
                    const rule = permissions[row.key];
                    const isSpecific = rule.scope === "SPECIFIC_EMPLOYEES";

                    return (
                      <div key={row.key}>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {row.label} <span className="text-rose-500">*</span>
                        </label>
                        <div className="flex flex-col gap-0 sm:flex-row sm:items-stretch">
                          <select
                            value={rule.scope}
                            onChange={(e) =>
                              updatePermissionScope(
                                row.key,
                                e.target.value as PermissionScope
                              )
                            }
                            className="w-full shrink-0 rounded-t-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none sm:w-52 sm:rounded-t-none sm:rounded-s-xs"
                          >
                            {(
                              Object.keys(scopeLabels) as PermissionScope[]
                            ).map((sc) => (
                              <option key={sc} value={sc}>
                                {scopeLabels[sc]}
                              </option>
                            ))}
                          </select>

                          <div
                            className={`flex min-h-[42px] flex-1 flex-wrap items-center gap-1.5 rounded-b-xs border border-t-0 border-slate-200 px-3 py-1.5 sm:rounded-b-none sm:rounded-e-xs sm:border-s-0 sm:border-t ${isSpecific ? "bg-white" : "bg-[#f1f4f8]"
                              }`}
                          >
                            {isSpecific && (
                              <>
                                {rule.employees.map((emp) => (
                                  <span
                                    key={emp}
                                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700"
                                  >
                                    {emp}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleEmployee(row.key, emp)
                                      }
                                      className="text-blue-400 hover:text-rose-600"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                ))}
                                {usersList.length > 0 && (
                                  <select
                                    value=""
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        toggleEmployee(row.key, e.target.value);
                                      }
                                    }}
                                    className="max-w-[190px] rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:outline-none"
                                  >
                                    <option value="">
                                      {isAr
                                        ? "-- اختر من المستخدمين --"
                                        : "-- Choose from users --"}
                                    </option>
                                    {usersList
                                      .filter((u) => !rule.employees.includes(u))
                                      .map((u) => (
                                        <option key={u} value={u}>
                                          {u}
                                        </option>
                                      ))}
                                  </select>
                                )}
                                <input
                                  type="text"
                                  value={employeeInput[row.key] ?? ""}
                                  onChange={(e) =>
                                    setEmployeeInput((prev) => ({
                                      ...prev,
                                      [row.key]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      const val = (employeeInput[row.key] ?? "").trim();
                                      if (val) {
                                        toggleEmployee(row.key, val);
                                        setUsersList((prev) =>
                                          prev.includes(val) ? prev : [...prev, val].sort()
                                        );
                                        setEmployeeInput((prev) => ({
                                          ...prev,
                                          [row.key]: "",
                                        }));
                                      }
                                    }
                                  }}
                                  placeholder={
                                    usersList.length === 0
                                      ? isAr
                                        ? "لا يوجد مستخدمون بعد — اكتب اسماً واضغط Enter"
                                        : "No users yet — type name & press Enter"
                                      : isAr
                                        ? "أو اكتب اسماً جديداً..."
                                        : "Or type a user name & press Enter..."
                                  }
                                  className="min-w-[180px] flex-1 bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
