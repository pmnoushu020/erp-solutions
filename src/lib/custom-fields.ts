export type CustomFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "NUMBER"
  | "DECIMAL"
  | "EMAIL"
  | "DATE"
  | "TIME"
  | "DATETIME"
  | "SELECT"
  | "MULTI_SELECT"
  | "RADIO"
  | "CHECKBOX"
  | "MULTI_CHECKBOX"
  | "URL"
  | "CURRENCY"
  | "FILE"
  | "IMAGE"
  | "RATING";

export interface CustomFieldTypeMeta {
  type: CustomFieldType;
  label: string;
  labelAr: string;
  defaultLabel: string;
  defaultLabelAr: string;
  hasOptions?: boolean;
  defaultPlaceholder?: string;
}

export const CUSTOM_FIELD_TYPES: readonly CustomFieldTypeMeta[] = [
  {
    type: "TEXT",
    label: "Single Line Field",
    labelAr: "حقل نصي من سطر واحد",
    defaultLabel: "Single Line Field",
    defaultLabelAr: "حقل نصي",
    defaultPlaceholder: "Enter text...",
  },
  {
    type: "TEXTAREA",
    label: "Multi Line Text",
    labelAr: "نص متعدد الأسطر",
    defaultLabel: "Multi Line Text",
    defaultLabelAr: "نص طويل",
    defaultPlaceholder: "Enter details...",
  },
  {
    type: "NUMBER",
    label: "Number",
    labelAr: "رقم",
    defaultLabel: "Number",
    defaultLabelAr: "رقم",
    defaultPlaceholder: "0",
  },
  {
    type: "DECIMAL",
    label: "Decimal",
    labelAr: "رقم عشري",
    defaultLabel: "Decimal",
    defaultLabelAr: "رقم عشري",
    defaultPlaceholder: "0.00",
  },
  {
    type: "EMAIL",
    label: "Email",
    labelAr: "بريد إلكتروني",
    defaultLabel: "Email",
    defaultLabelAr: "البريد الإلكتروني",
    defaultPlaceholder: "name@example.com",
  },
  {
    type: "DATE",
    label: "Date",
    labelAr: "تاريخ",
    defaultLabel: "Date",
    defaultLabelAr: "التاريخ",
  },
  {
    type: "TIME",
    label: "Time",
    labelAr: "وقت",
    defaultLabel: "Time",
    defaultLabelAr: "الوقت",
  },
  {
    type: "DATETIME",
    label: "Date-Time",
    labelAr: "التاريخ والوقت",
    defaultLabel: "Date-Time",
    defaultLabelAr: "التاريخ والوقت",
  },
  {
    type: "SELECT",
    label: "Dropdown",
    labelAr: "قائمة منسدلة",
    defaultLabel: "Dropdown",
    defaultLabelAr: "قائمة اختيار",
    hasOptions: true,
    defaultPlaceholder: "Select an option...",
  },
  {
    type: "MULTI_SELECT",
    label: "Multiple Choice Dropdown",
    labelAr: "قائمة اختيار متعدد",
    defaultLabel: "Multiple Choice Dropdown",
    defaultLabelAr: "اختيار متعدد",
    hasOptions: true,
  },
  {
    type: "RADIO",
    label: "Radio",
    labelAr: "أزرار اختيار",
    defaultLabel: "Radio",
    defaultLabelAr: "اختيار واحد",
    hasOptions: true,
  },
  {
    type: "CHECKBOX",
    label: "Checkbox",
    labelAr: "مربع اختيار",
    defaultLabel: "Checkbox",
    defaultLabelAr: "تأكيد / خيار",
  },
  {
    type: "MULTI_CHECKBOX",
    label: "Multiple-Checkboxes",
    labelAr: "مربعات اختيار متعددة",
    defaultLabel: "Multiple-Checkboxes",
    defaultLabelAr: "خيارات متعددة",
    hasOptions: true,
  },
  {
    type: "URL",
    label: "Website",
    labelAr: "موقع إلكتروني",
    defaultLabel: "Website",
    defaultLabelAr: "الموقع الإلكتروني",
    defaultPlaceholder: "https://example.com",
  },
  {
    type: "CURRENCY",
    label: "Currency",
    labelAr: "مبلغ / عملة",
    defaultLabel: "Currency",
    defaultLabelAr: "مبلغ مالي",
    defaultPlaceholder: "0.00",
  },
  {
    type: "FILE",
    label: "File Upload",
    labelAr: "رفع ملف",
    defaultLabel: "File Upload",
    defaultLabelAr: "مرفق ملف",
  },
  {
    type: "IMAGE",
    label: "Image Upload",
    labelAr: "رفع صورة",
    defaultLabel: "Image Upload",
    defaultLabelAr: "صورة مرفقة",
  },
  {
    type: "RATING",
    label: "Rating",
    labelAr: "تقييم",
    defaultLabel: "Rating",
    defaultLabelAr: "التقييم",
  },
];

export const VALID_CUSTOM_FIELD_TYPES = new Set<string>(
  CUSTOM_FIELD_TYPES.map((f) => f.type)
);

export function getCustomFieldMeta(type: string): CustomFieldTypeMeta {
  return (
    CUSTOM_FIELD_TYPES.find((f) => f.type === type) ?? CUSTOM_FIELD_TYPES[0]
  );
}

export interface CustomFieldFileValue {
  name: string;
  size: number;
  mimeType: string;
  dataUrl: string;
}

export interface InvoiceCustomFieldConfig {
  id: string;
  fieldKey: string;
  fieldType: CustomFieldType;
  label: string;
  labelAr: string | null;
  placeholder: string | null;
  defaultValue: string | null;
  options: string[];
  required: boolean;
  showOnPrint: boolean;
  sortOrder: number;
}

export function normalizeCustomFieldOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0);
}

export function slugifyFieldKey(label: string, fallbackIndex: number): string {
  const cleaned = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  if (!cleaned) return `field_${fallbackIndex + 1}`;
  return cleaned;
}

export function isFileValue(value: unknown): value is CustomFieldFileValue {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    "dataUrl" in value &&
    typeof (value as CustomFieldFileValue).name === "string" &&
    typeof (value as CustomFieldFileValue).dataUrl === "string"
  );
}

export function isCustomFieldEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return Number.isNaN(value);
  if (isFileValue(value)) return value.dataUrl.length === 0;
  return true;
}

export function sanitizeCustomFieldValues(
  value: unknown
): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (!k.trim()) continue;
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    result[k] = v;
  }
  return Object.keys(result).length > 0 ? result : null;
}

export interface PrintableCustomFieldEntry {
  key: string;
  label: string;
  type: CustomFieldType;
  value: unknown;
}
