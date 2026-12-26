"use client";

import React, { useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Save, ScanBarcode } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface WarehouseOption {
  id: string;
  name: string;
  nameAr: string | null;
  code: string;
}

interface EmployeeWarehouseRecord {
  id: string;
  employeeName: string;
  email: string;
  defaultWarehouse: string;
  accessLevel: "FULL_ACCESS" | "VIEW_ONLY" | "CREATE_INVOICES" | "UPDATE_STOCK";
  canSwitchWarehouse: boolean;
}

interface BarcodeSettingsData {
  autoGenerate: boolean;
  format: "CODE128" | "EAN13" | "EAN8" | "QR";
  prefix: string;
  labelWidthMm: number;
  labelHeightMm: number;
  showProductName: boolean;
  showPrice: boolean;
  showSku: boolean;
  includeVatInPrice: boolean;
}

interface InventoryCustomFieldItem {
  id: string;
  label: string;
  labelAr: string;
  fieldType: "TEXT" | "NUMBER" | "DATE" | "SELECT" | "CHECKBOX";
  options: string;
  required: boolean;
  showOnPrint: boolean;
}

interface PrintableTemplatesData {
  stocktaking: {
    title: string;
    titleAr: string;
    paperSize: string;
    showLogo: boolean;
    showSystemQty: boolean;
    showNotesColumn: boolean;
    footerNote: string;
  };
  requisition: {
    title: string;
    titleAr: string;
    paperSize: string;
    showLogo: boolean;
    showCost: boolean;
    showSignatures: boolean;
    footerNote: string;
  };
  barcodeLabel: {
    title: string;
    titleAr: string;
    paperSize: string;
    showLogo: boolean;
    showProductName: boolean;
    showPrice: boolean;
    footerNote: string;
  };
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const ACCESS_LABELS: Array<{
  value: EmployeeWarehouseRecord["accessLevel"];
  en: string;
  ar: string;
}> = [
  { value: "FULL_ACCESS", en: "Full Access", ar: "صلاحية كاملة" },
  { value: "VIEW_ONLY", en: "View Only", ar: "عرض فقط" },
  { value: "CREATE_INVOICES", en: "Create Invoices", ar: "إنشاء الفواتير" },
  { value: "UPDATE_STOCK", en: "Update Stock", ar: "تحديث المخزون" },
];

export function EmployeeWarehousesManager({
  items,
  warehouses,
  isAr,
  saving,
  onSaveAll,
}: {
  items: EmployeeWarehouseRecord[];
  warehouses: WarehouseOption[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: EmployeeWarehouseRecord[]) => Promise<void>;
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [employeeName, setEmployeeName] = useState("");
  const [email, setEmail] = useState("");
  const [defaultWarehouse, setDefaultWarehouse] = useState(
    warehouses[0]?.name || "Primary Warehouse"
  );
  const [accessLevel, setAccessLevel] =
    useState<EmployeeWarehouseRecord["accessLevel"]>("FULL_ACCESS");
  const [canSwitchWarehouse, setCanSwitchWarehouse] = useState(true);

  const openAdd = () => {
    setEditingId(null);
    setEmployeeName("");
    setEmail("");
    setDefaultWarehouse(warehouses[0]?.name || "Primary Warehouse");
    setAccessLevel("FULL_ACCESS");
    setCanSwitchWarehouse(true);
    setShowModal(true);
  };

  const openEdit = (rec: EmployeeWarehouseRecord) => {
    setEditingId(rec.id);
    setEmployeeName(rec.employeeName);
    setEmail(rec.email || "");
    setDefaultWarehouse(rec.defaultWarehouse);
    setAccessLevel(rec.accessLevel);
    setCanSwitchWarehouse(rec.canSwitchWarehouse);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeName.trim()) return;
    const record: EmployeeWarehouseRecord = {
      id: editingId ?? makeId("emp-wh"),
      employeeName: employeeName.trim(),
      email: email.trim(),
      defaultWarehouse,
      accessLevel,
      canSwitchWarehouse,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  const accessLabel = (val: EmployeeWarehouseRecord["accessLevel"]) => {
    const f = ACCESS_LABELS.find((x) => x.value === val);
    return f ? (isAr ? f.ar : f.en) : val;
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة صلاحية مستخدم" : "Assign User Warehouse"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">
                {isAr ? "الموظف / المستخدم" : "Employee / User"}
              </th>
              <th className="px-4 py-3 text-start">
                {isAr ? "المستودع الافتراضي" : "Default Warehouse"}
              </th>
              <th className="px-4 py-3 text-start">
                {isAr ? "مستوى الوصول" : "Access Level"}
              </th>
              <th className="px-4 py-3 text-center">
                {isAr ? "تبديل المستودع" : "Can Switch"}
              </th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {isAr
                    ? "لم يتم تعيين مستودعات افتراضية للمستخدمين بعد."
                    : "No employee warehouse assignments yet. Click \"Assign User Warehouse\" to add one."}
                </td>
              </tr>
            ) : (
              items.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {rec.employeeName}
                    </div>
                    {rec.email && (
                      <div className="text-xs text-slate-500">{rec.email}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">
                    {rec.defaultWarehouse}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                      {accessLabel(rec.accessLevel)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {rec.canSwitchWarehouse
                      ? isAr
                        ? "نعم"
                        : "Yes"
                      : isAr
                        ? "لا"
                        : "No"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(rec)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveAll(items.filter((x) => x.id !== rec.id))
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل صلاحية المستخدم"
                    : "Edit User Assignment"
                  : isAr
                    ? "تعيين مستودع لمستخدم"
                    : "Assign User Warehouse"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم الموظف / المستخدم" : "Employee / User Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "البريد الإلكتروني" : "Email (optional)"}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "المستودع الافتراضي" : "Default Warehouse"}
                </label>
                <select
                  value={defaultWarehouse}
                  onChange={(e) => setDefaultWarehouse(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {warehouses.length > 0 ? (
                    warehouses.map((w) => (
                      <option key={w.id} value={w.name}>
                        {isAr && w.nameAr ? w.nameAr : w.name}
                      </option>
                    ))
                  ) : (
                    <option value="Primary Warehouse">Primary Warehouse</option>
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "مستوى الوصول" : "Access Level"}
                </label>
                <select
                  value={accessLevel}
                  onChange={(e) =>
                    setAccessLevel(
                      e.target.value as EmployeeWarehouseRecord["accessLevel"]
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {ACCESS_LABELS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isAr ? opt.ar : opt.en}
                    </option>
                  ))}
                </select>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={canSwitchWarehouse}
                  onChange={(e) => setCanSwitchWarehouse(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  {isAr
                    ? "السماح بالتبديل بين المستودعات"
                    : "Allow switching warehouses"}
                </span>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function BarcodeSettingsManager({
  initial,
  isAr,
  saving,
  onSave,
}: {
  initial: BarcodeSettingsData;
  isAr: boolean;
  saving: boolean;
  onSave: (next: BarcodeSettingsData) => Promise<void>;
}) {
  const [form, setForm] = useState<BarcodeSettingsData>(initial);

  const update = <K extends keyof BarcodeSettingsData>(
    key: K,
    val: BarcodeSettingsData[K]
  ) => setForm((prev) => ({ ...prev, [key]: val }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(form);
      }}
      className="grid grid-cols-1 gap-5 lg:grid-cols-3"
    >
      <div className="space-y-4 rounded-xs border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "صيغة الباركود" : "Barcode Format"}
            </label>
            <select
              value={form.format}
              onChange={(e) =>
                update("format", e.target.value as BarcodeSettingsData["format"])
              }
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="CODE128">CODE 128</option>
              <option value="EAN13">EAN-13</option>
              <option value="EAN8">EAN-8</option>
              <option value="QR">QR Code</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "بادئة الباركود" : "Barcode Prefix"}
            </label>
            <input
              type="text"
              value={form.prefix}
              onChange={(e) => update("prefix", e.target.value)}
              className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "عرض الملصق (مم)" : "Label Width (mm)"}
            </label>
            <input
              type="number"
              min={20}
              value={form.labelWidthMm}
              onChange={(e) =>
                update("labelWidthMm", Number(e.target.value) || 50)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "ارتفاع الملصق (مم)" : "Label Height (mm)"}
            </label>
            <input
              type="number"
              min={15}
              value={form.labelHeightMm}
              onChange={(e) =>
                update("labelHeightMm", Number(e.target.value) || 30)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {(
            [
              ["autoGenerate", isAr ? "توليد تلقائي للباركود" : "Auto-generate Barcode"],
              ["showProductName", isAr ? "إظهار اسم المنتج" : "Show Product Name"],
              ["showSku", isAr ? "إظهار الكود (SKU)" : "Show SKU Code"],
              ["showPrice", isAr ? "إظهار السعر" : "Show Selling Price"],
              ["includeVatInPrice", isAr ? "السعر شامل الضريبة" : "Include VAT in Label Price"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(e) => update(key, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{isAr ? "حفظ الإعدادات" : "Save Settings"}</span>
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <ScanBarcode className="h-4 w-4" />
          <span>{isAr ? "معاينة الملصق" : "Label Preview"}</span>
        </h3>
        <div className="mx-auto flex max-w-[240px] flex-col items-center justify-center rounded-md border-2 border-dashed border-slate-300 bg-white px-4 py-5 text-center">
          {form.showProductName && (
            <p className="text-xs font-bold text-slate-900">
              {isAr ? "اسم المنتج النموذجي" : "Sample Product Name"}
            </p>
          )}
          <div className="my-2 flex h-12 w-full items-end justify-center gap-[2px]">
            {[3, 1, 2, 1, 3, 2, 1, 1, 3, 2, 2, 1, 3, 1, 2, 3, 1, 2, 1, 3].map(
              (w, i) => (
                <div
                  key={i}
                  style={{ width: `${w}px` }}
                  className="h-full bg-slate-900"
                />
              )
            )}
          </div>
          {form.showSku && (
            <p className="font-mono text-[11px] tracking-widest text-slate-600">
              {form.prefix || "PRD"}-0001
            </p>
          )}
          {form.showPrice && (
            <p className="mt-1 text-sm font-extrabold text-slate-900">
              115.00 SAR{" "}
              {form.includeVatInPrice && (
                <span className="text-[10px] font-medium text-slate-500">
                  {isAr ? "شامل الضريبة" : "incl. VAT"}
                </span>
              )}
            </p>
          )}
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-400">
          {form.labelWidthMm} × {form.labelHeightMm} mm • {form.format}
        </p>
      </div>
    </form>
  );
}

export function InventoryCustomFieldsManager({
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  items: InventoryCustomFieldItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: InventoryCustomFieldItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [labelAr, setLabelAr] = useState("");
  const [fieldType, setFieldType] =
    useState<InventoryCustomFieldItem["fieldType"]>("TEXT");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);
  const [showOnPrint, setShowOnPrint] = useState(true);

  const openAdd = () => {
    setEditingId(null);
    setLabel("");
    setLabelAr("");
    setFieldType("TEXT");
    setOptions("");
    setRequired(false);
    setShowOnPrint(true);
    setShowModal(true);
  };

  const openEdit = (f: InventoryCustomFieldItem) => {
    setEditingId(f.id);
    setLabel(f.label);
    setLabelAr(f.labelAr || "");
    setFieldType(f.fieldType);
    setOptions(f.options || "");
    setRequired(Boolean(f.required));
    setShowOnPrint(Boolean(f.showOnPrint));
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const record: InventoryCustomFieldItem = {
      id: editingId ?? makeId("cf"),
      label: label.trim(),
      labelAr: labelAr.trim(),
      fieldType,
      options: fieldType === "SELECT" ? options.trim() : "",
      required,
      showOnPrint,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [...items, record];
    await onSaveAll(next);
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة حقل مخصص" : "Add Custom Field"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "اسم الحقل" : "Field Label"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "النوع" : "Type"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "إلزامي" : "Required"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "في الطباعة" : "On Print"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {isAr
                    ? "لا توجد حقول مخصصة بعد. اضغط إضافة حقل مخصص."
                    : "No custom fields added yet. Click \"Add Custom Field\" to create one."}
                </td>
              </tr>
            ) : (
              items.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {isAr && f.labelAr ? f.labelAr : f.label}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {f.fieldType}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {f.required ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {f.showOnPrint ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(f)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveAll(items.filter((x) => x.id !== f.id))
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الحقل المخصص"
                    : "Edit Custom Field"
                  : isAr
                    ? "إضافة حقل مخصص"
                    : "Add Custom Field"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Label (EN)") : "Field Label"} *
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Label (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={labelAr}
                    onChange={(e) => setLabelAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نوع الحقل" : "Field Type"}
                </label>
                <select
                  value={fieldType}
                  onChange={(e) =>
                    setFieldType(
                      e.target.value as InventoryCustomFieldItem["fieldType"]
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="TEXT">{isAr ? "نص" : "Text"}</option>
                  <option value="NUMBER">{isAr ? "رقم" : "Number"}</option>
                  <option value="DATE">{isAr ? "تاريخ" : "Date"}</option>
                  <option value="SELECT">{isAr ? "قائمة خيارات" : "Dropdown Select"}</option>
                  <option value="CHECKBOX">{isAr ? "مربع اختيار" : "Checkbox"}</option>
                </select>
              </div>
              {fieldType === "SELECT" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الخيارات (مفصولة بفاصلة)" : "Options (comma-separated)"}
                  </label>
                  <input
                    type="text"
                    value={options}
                    onChange={(e) => setOptions(e.target.value)}
                    placeholder="Red, Blue, Green"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={required}
                    onChange={(e) => setRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>{isAr ? "حقل إلزامي" : "Required"}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={showOnPrint}
                    onChange={(e) => setShowOnPrint(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>{isAr ? "إظهار في الطباعة" : "Show on Print"}</span>
                </label>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function PrintableTemplatesManager({
  initial,
  isAr,
  saving,
  onSave,
}: {
  initial: PrintableTemplatesData;
  isAr: boolean;
  saving: boolean;
  onSave: (next: PrintableTemplatesData) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [templates, setTemplates] = useState<PrintableTemplatesData>(initial);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(templates);
      }}
      className="space-y-4"
    >
      {/* Stocktaking Sheet Template */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          {isAr ? "قالب كشف الجرد" : "Stocktaking Sheet Template"}
        </h3>
        <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {arabicEnabled ? (isAr ? "العنوان (إنجليزي)" : "Title (EN)") : "Sheet Title"}
            </label>
            <input
              type="text"
              value={templates.stocktaking.title}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  stocktaking: { ...prev.stocktaking, title: e.target.value },
                }))
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          {arabicEnabled && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "العنوان (عربي)" : "Title (AR)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={templates.stocktaking.titleAr}
                onChange={(e) =>
                  setTemplates((prev) => ({
                    ...prev,
                    stocktaking: { ...prev.stocktaking, titleAr: e.target.value },
                  }))
                }
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "حجم الورق" : "Paper Size"}
            </label>
            <select
              value={templates.stocktaking.paperSize}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  stocktaking: { ...prev.stocktaking, paperSize: e.target.value },
                }))
              }
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="A4">A4</option>
              <option value="A5">A5</option>
              <option value="THERMAL_80">Thermal 80mm</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-700">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.stocktaking.showLogo}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  stocktaking: { ...prev.stocktaking, showLogo: e.target.checked },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "إظهار الشعار" : "Show Logo"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.stocktaking.showSystemQty}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  stocktaking: {
                    ...prev.stocktaking,
                    showSystemQty: e.target.checked,
                  },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "إظهار كمية النظام" : "Show System Qty"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.stocktaking.showNotesColumn}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  stocktaking: {
                    ...prev.stocktaking,
                    showNotesColumn: e.target.checked,
                  },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "عمود الملاحظات" : "Show Notes Column"}</span>
          </label>
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isAr ? "تذييل الصفحة" : "Footer Note"}
          </label>
          <input
            type="text"
            value={templates.stocktaking.footerNote}
            onChange={(e) =>
              setTemplates((prev) => ({
                ...prev,
                stocktaking: { ...prev.stocktaking, footerNote: e.target.value },
              }))
            }
            className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Requisition Template */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          {isAr ? "قالب إذن الصرف / الإضافة" : "Stock Requisition Template"}
        </h3>
        <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {arabicEnabled ? (isAr ? "العنوان (إنجليزي)" : "Title (EN)") : "Document Title"}
            </label>
            <input
              type="text"
              value={templates.requisition.title}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  requisition: { ...prev.requisition, title: e.target.value },
                }))
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          {arabicEnabled && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "العنوان (عربي)" : "Title (AR)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={templates.requisition.titleAr}
                onChange={(e) =>
                  setTemplates((prev) => ({
                    ...prev,
                    requisition: { ...prev.requisition, titleAr: e.target.value },
                  }))
                }
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "حجم الورق" : "Paper Size"}
            </label>
            <select
              value={templates.requisition.paperSize}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  requisition: { ...prev.requisition, paperSize: e.target.value },
                }))
              }
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="A4">A4</option>
              <option value="A5">A5</option>
              <option value="THERMAL_80">Thermal 80mm</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-700">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.requisition.showLogo}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  requisition: { ...prev.requisition, showLogo: e.target.checked },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "إظهار الشعار" : "Show Logo"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.requisition.showCost}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  requisition: { ...prev.requisition, showCost: e.target.checked },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "إظهار التكلفة" : "Show Unit Cost"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={templates.requisition.showSignatures}
              onChange={(e) =>
                setTemplates((prev) => ({
                  ...prev,
                  requisition: {
                    ...prev.requisition,
                    showSignatures: e.target.checked,
                  },
                }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span>{isAr ? "خانة التوقيعات" : "Show Signatures"}</span>
          </label>
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isAr ? "تذييل الصفحة" : "Footer Note"}
          </label>
          <input
            type="text"
            value={templates.requisition.footerNote}
            onChange={(e) =>
              setTemplates((prev) => ({
                ...prev,
                requisition: { ...prev.requisition, footerNote: e.target.value },
              }))
            }
            className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{isAr ? "حفظ القوالب" : "Save Templates"}</span>
        </button>
      </div>
    </form>
  );
}
