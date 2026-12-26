"use client";

import React, { useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2 } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface NamedItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  isActive: boolean;
}

interface UnitTemplateItem {
  id: string;
  name: string;
  nameAr: string;
  symbol: string;
  baseUnit: string;
  conversionFactor: number;
  isActive: boolean;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function SimpleListManager({
  kind,
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  kind: "categories" | "brands";
  items: NamedItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: NamedItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const singularEn = kind === "categories" ? "Category" : "Brand";
  const singularAr = kind === "categories" ? "تصنيف" : "علامة تجارية";

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setDescription("");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (item: NamedItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameAr(item.nameAr || "");
    setDescription(item.description || "");
    setIsActive(item.isActive !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const record: NamedItem = {
      id: editingId ?? makeId(kind),
      name: name.trim(),
      nameAr: nameAr.trim(),
      description: description.trim(),
      isActive,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? `هل تريد حذف هذا الـ${singularAr}؟` : `Delete this ${singularEn.toLowerCase()}?`
      )
    ) {
      return;
    }
    await onSaveAll(items.filter((x) => x.id !== id));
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
          <span>{isAr ? `إضافة ${singularAr}` : `Add ${singularEn}`}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[600px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الاسم" : "Name"}</th>
              <th className="px-4 py-3 text-start">
                {isAr ? "الوصف" : "Description"}
              </th>
              <th className="px-4 py-3 text-center">
                {isAr ? "الحالة" : "Status"}
              </th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {isAr
                    ? `لا توجد سجلات بعد. اضغط إضافة ${singularAr}.`
                    : `No ${kind} added yet. Click "Add ${singularEn}" to create one.`}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    <div>{isAr && item.nameAr ? item.nameAr : item.name}</div>
                    {item.nameAr && !isAr && (
                      <div className="text-xs font-normal text-slate-500">
                        {item.nameAr}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {item.description || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.isActive
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "غير نشط"
                          : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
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
                    ? `تعديل ${singularAr}`
                    : `Edit ${singularEn}`
                  : isAr
                    ? `إضافة ${singularAr}`
                    : `Add ${singularEn}`}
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
                  {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : `${singularEn} Name`} *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوصف" : "Description"}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>{isAr ? "نشط" : "Active"}</span>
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

export function UnitTemplatesManager({
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  items: UnitTemplateItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: UnitTemplateItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [symbol, setSymbol] = useState("");
  const [baseUnit, setBaseUnit] = useState("Pcs");
  const [conversionFactor, setConversionFactor] = useState("1");
  const [isActive, setIsActive] = useState(true);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setSymbol("");
    setBaseUnit("Pcs");
    setConversionFactor("1");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (u: UnitTemplateItem) => {
    setEditingId(u.id);
    setName(u.name);
    setNameAr(u.nameAr || "");
    setSymbol(u.symbol);
    setBaseUnit(u.baseUnit);
    setConversionFactor(String(u.conversionFactor));
    setIsActive(u.isActive !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !symbol.trim()) return;
    const record: UnitTemplateItem = {
      id: editingId ?? makeId("unit"),
      name: name.trim(),
      nameAr: nameAr.trim(),
      symbol: symbol.trim(),
      baseUnit: baseUnit.trim() || symbol.trim(),
      conversionFactor: Math.max(0.0001, Number(conversionFactor) || 1),
      isActive,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [...items, record];
    await onSaveAll(next);
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذه الوحدة؟" : "Delete this unit template?"
      )
    ) {
      return;
    }
    await onSaveAll(items.filter((x) => x.id !== id));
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
          <span>{isAr ? "إضافة وحدة" : "Add Unit Template"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[650px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الوحدة" : "Unit Name"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Symbol"}</th>
              <th className="px-4 py-3 text-start">
                {isAr ? "معامل التحويل" : "Conversion"}
              </th>
              <th className="px-4 py-3 text-center">
                {isAr ? "الحالة" : "Status"}
              </th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-semibold text-slate-900">
                  {isAr && u.nameAr ? u.nameAr : u.name}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">
                  {u.symbol}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  1 {u.symbol} = {u.conversionFactor} {u.baseUnit}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      u.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {u.isActive
                      ? isAr
                        ? "نشط"
                        : "Active"
                      : isAr
                        ? "غير نشط"
                        : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(u.id)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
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
                    ? "تعديل قالب الوحدة"
                    : "Edit Unit Template"
                  : isAr
                    ? "إضافة قالب وحدة"
                    : "Add Unit Template"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Unit Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Carton"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    placeholder="كرتون"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الرمز" : "Symbol"} *
                </label>
                <input
                  type="text"
                  required
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="CTN"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوحدة الأساسية" : "Base Unit"}
                </label>
                <input
                  type="text"
                  value={baseUnit}
                  onChange={(e) => setBaseUnit(e.target.value)}
                  placeholder="Pcs"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "معامل التحويل" : "Conversion Factor"}
                </label>
                <input
                  type="number"
                  min={0.0001}
                  step="any"
                  value={conversionFactor}
                  onChange={(e) => setConversionFactor(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>{isAr ? "نشط" : "Active"}</span>
            </label>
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
