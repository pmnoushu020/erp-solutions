import { prisma } from "@/lib/prisma";

export const PERMISSION_MODULES = [
  { key: "dashboard", label: "Dashboard & KPIs", labelAr: "لوحة التحكم" },
  { key: "sales", label: "Sales & Invoicing", labelAr: "المبيعات والفوترة" },
  { key: "clients", label: "Clients & CRM", labelAr: "العملاء" },
  { key: "inventory", label: "Inventory & Warehouses", labelAr: "المخزون والمستودعات" },
  { key: "purchases", label: "Purchases & Suppliers", labelAr: "المشتريات والموردين" },
  { key: "finance", label: "Finance & Treasuries", labelAr: "المالية والخزائن" },
  { key: "accounting", label: "Accounting & Journals", labelAr: "المحاسبة والقيود" },
  { key: "employees", label: "Employees, Users & Roles", labelAr: "الموظفون والمستخدمون" },
  { key: "reports", label: "Reports & Analytics", labelAr: "التقارير والتحليلات" },
  { key: "templates", label: "Templates & Documents", labelAr: "القوالب والمستندات" },
  { key: "settings", label: "System Settings", labelAr: "إعدادات النظام" },
  { key: "ai_assistant", label: "AI Assistant (Optional Add-on)", labelAr: "المساعد الذكي (إضافة اختيارية)" },
] as const;

export const PERMISSION_ACTIONS = [
  { key: "view", label: "View", labelAr: "عرض" },
  { key: "create", label: "Create", labelAr: "إنشاء" },
  { key: "edit", label: "Edit", labelAr: "تعديل" },
  { key: "delete", label: "Delete", labelAr: "حذف" },
  { key: "approve", label: "Approve", labelAr: "اعتماد" },
  { key: "export", label: "Export", labelAr: "تصدير" },
] as const;

export type ModuleKey = (typeof PERMISSION_MODULES)[number]["key"];
export type ActionKey = (typeof PERMISSION_ACTIONS)[number]["key"];
export type RolePermissionMatrix = Record<ModuleKey, Record<ActionKey, boolean>>;

export function buildEmptyPermissions(defaultVal = false): RolePermissionMatrix {
  const matrix = {} as RolePermissionMatrix;
  for (const m of PERMISSION_MODULES) {
    const actions = {} as Record<ActionKey, boolean>;
    for (const a of PERMISSION_ACTIONS) {
      actions[a.key] = defaultVal;
    }
    matrix[m.key] = actions;
  }
  return matrix;
}

export function normalizePermissions(raw: unknown): RolePermissionMatrix {
  const base = buildEmptyPermissions(false);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;
  for (const m of PERMISSION_MODULES) {
    const modVal = obj[m.key];
    if (modVal && typeof modVal === "object" && !Array.isArray(modVal)) {
      const mObj = modVal as Record<string, unknown>;
      for (const a of PERMISSION_ACTIONS) {
        if (typeof mObj[a.key] === "boolean") {
          base[m.key][a.key] = mObj[a.key] as boolean;
        }
      }
    }
  }
  return base;
}

export function mergePermissions(
  baseMatrix: RolePermissionMatrix,
  overrideRaw: unknown
): RolePermissionMatrix {
  const result = normalizePermissions(baseMatrix);
  if (!overrideRaw || typeof overrideRaw !== "object" || Array.isArray(overrideRaw)) {
    return result;
  }
  const obj = overrideRaw as Record<string, unknown>;
  for (const m of PERMISSION_MODULES) {
    const modVal = obj[m.key];
    if (modVal && typeof modVal === "object" && !Array.isArray(modVal)) {
      const mObj = modVal as Record<string, unknown>;
      for (const a of PERMISSION_ACTIONS) {
        if (typeof mObj[a.key] === "boolean") {
          result[m.key][a.key] = mObj[a.key] as boolean;
        }
      }
    }
  }
  return result;
}

export interface EmployeeSettingsConfig {
  codePrefix: string;
  nextNumber: number;
  numberPadding: number;
  defaultEmploymentType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN";
  defaultCurrency: string;
  defaultRoleId: string;
  allowSystemAccessByDefault: boolean;
  requireEmail: boolean;
  departments: string[];
  departmentCodes: Record<string, string>;
  jobTitles: string[];
  workingDays: string[];
  shiftStart: string;
  shiftEnd: string;
}

export const DEFAULT_EMPLOYEE_SETTINGS: EmployeeSettingsConfig = {
  codePrefix: "EMP-",
  nextNumber: 1,
  numberPadding: 4,
  defaultEmploymentType: "FULL_TIME",
  defaultCurrency: "SAR",
  defaultRoleId: "",
  allowSystemAccessByDefault: true,
  requireEmail: false,
  departments: [
    "Management",
    "Finance & Accounting",
    "Sales & Marketing",
    "Operations & Inventory",
    "Purchasing",
    "HR & Administration",
  ],
  departmentCodes: {},
  jobTitles: [
    "General Manager",
    "Chief Accountant",
    "Accountant",
    "Sales Manager",
    "Sales Representative",
    "Cashier",
    "Warehouse Keeper",
    "Purchasing Officer",
  ],
  workingDays: ["SUN", "MON", "TUE", "WED", "THU"],
  shiftStart: "09:00",
  shiftEnd: "17:00",
};

export function readEmployeeSettings(raw: unknown): EmployeeSettingsConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_EMPLOYEE_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    codePrefix:
      typeof obj.codePrefix === "string"
        ? obj.codePrefix
        : DEFAULT_EMPLOYEE_SETTINGS.codePrefix,
    nextNumber:
      typeof obj.nextNumber === "number" && obj.nextNumber >= 1
        ? obj.nextNumber
        : DEFAULT_EMPLOYEE_SETTINGS.nextNumber,
    numberPadding:
      typeof obj.numberPadding === "number" && obj.numberPadding >= 1
        ? obj.numberPadding
        : DEFAULT_EMPLOYEE_SETTINGS.numberPadding,
    defaultEmploymentType:
      obj.defaultEmploymentType === "PART_TIME" ||
      obj.defaultEmploymentType === "CONTRACT" ||
      obj.defaultEmploymentType === "INTERN"
        ? obj.defaultEmploymentType
        : "FULL_TIME",
    defaultCurrency:
      typeof obj.defaultCurrency === "string" && obj.defaultCurrency
        ? obj.defaultCurrency
        : DEFAULT_EMPLOYEE_SETTINGS.defaultCurrency,
    defaultRoleId:
      typeof obj.defaultRoleId === "string" ? obj.defaultRoleId : "",
    allowSystemAccessByDefault:
      typeof obj.allowSystemAccessByDefault === "boolean"
        ? obj.allowSystemAccessByDefault
        : DEFAULT_EMPLOYEE_SETTINGS.allowSystemAccessByDefault,
    requireEmail:
      typeof obj.requireEmail === "boolean"
        ? obj.requireEmail
        : DEFAULT_EMPLOYEE_SETTINGS.requireEmail,
    departments: Array.isArray(obj.departments)
      ? obj.departments.filter((d): d is string => typeof d === "string" && d.trim() !== "")
      : [...DEFAULT_EMPLOYEE_SETTINGS.departments],
    departmentCodes:
      obj.departmentCodes &&
      typeof obj.departmentCodes === "object" &&
      !Array.isArray(obj.departmentCodes)
        ? Object.fromEntries(
            Object.entries(obj.departmentCodes as Record<string, unknown>)
              .filter(([, v]) => typeof v === "string" && v.trim() !== "")
              .map(([k, v]) => [k, String(v).trim()])
          )
        : {},
    jobTitles: Array.isArray(obj.jobTitles)
      ? obj.jobTitles.filter((d): d is string => typeof d === "string" && d.trim() !== "")
      : [...DEFAULT_EMPLOYEE_SETTINGS.jobTitles],
    workingDays: Array.isArray(obj.workingDays)
      ? obj.workingDays.filter((d): d is string => typeof d === "string")
      : [...DEFAULT_EMPLOYEE_SETTINGS.workingDays],
    shiftStart:
      typeof obj.shiftStart === "string" && obj.shiftStart
        ? obj.shiftStart
        : DEFAULT_EMPLOYEE_SETTINGS.shiftStart,
    shiftEnd:
      typeof obj.shiftEnd === "string" && obj.shiftEnd
        ? obj.shiftEnd
        : DEFAULT_EMPLOYEE_SETTINGS.shiftEnd,
  };
}

export function formatDepartmentWithCode(
  department: string | null | undefined,
  departmentCodes?: Record<string, string> | null
): string {
  const name = typeof department === "string" ? department.trim() : "";
  if (!name) return "";
  const code = departmentCodes?.[name]?.trim();
  return code ? `${code} — ${name}` : name;
}

export interface EmployeeChildDetail {
  name: string;
  dob: string;
  gender: string;
}

export interface EmployeeProfileExtra {
  passportNumber: string;
  fatherName: string;
  dateOfBirth: string;
  gender: "" | "MALE" | "FEMALE";
  maritalStatus: "SINGLE" | "MARRIED";
  permanentAddress: string;
  permanentCity: string;
  permanentState: string;
  permanentZipCode: string;
  permanentContact1: string;
  permanentContact2: string;
  basicSalary: number;
  housingAllowance: number;
  travelAllowance: number;
  otherAllowances: number;
  spouseName: string;
  spouseDob: string;
  spouseMobile: string;
  kids: EmployeeChildDetail[];
}

export const EMPTY_KIDS: EmployeeChildDetail[] = [
  { name: "", dob: "", gender: "" },
  { name: "", dob: "", gender: "" },
  { name: "", dob: "", gender: "" },
];

export const DEFAULT_EMPLOYEE_PROFILE_EXTRA: EmployeeProfileExtra = {
  passportNumber: "",
  fatherName: "",
  dateOfBirth: "",
  gender: "",
  maritalStatus: "SINGLE",
  permanentAddress: "",
  permanentCity: "",
  permanentState: "",
  permanentZipCode: "",
  permanentContact1: "",
  permanentContact2: "",
  basicSalary: 0,
  housingAllowance: 0,
  travelAllowance: 0,
  otherAllowances: 0,
  spouseName: "",
  spouseDob: "",
  spouseMobile: "",
  kids: EMPTY_KIDS.map((k) => ({ ...k })),
};

export function normalizeEmployeeProfileExtra(raw: unknown): EmployeeProfileExtra {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };
  const rawGender = str(o.gender).toUpperCase();
  const gender: "" | "MALE" | "FEMALE" =
    rawGender === "MALE" || rawGender === "FEMALE" ? rawGender : "";
  const rawMarital = str(o.maritalStatus).toUpperCase();
  const maritalStatus: "SINGLE" | "MARRIED" =
    rawMarital === "MARRIED" ? "MARRIED" : "SINGLE";

  const rawKids = Array.isArray(o.kids) ? o.kids : [];
  const kids: EmployeeChildDetail[] = [0, 1, 2].map((idx) => {
    const item =
      rawKids[idx] && typeof rawKids[idx] === "object" && !Array.isArray(rawKids[idx])
        ? (rawKids[idx] as Record<string, unknown>)
        : {};
    return {
      name: str(item.name),
      dob: str(item.dob),
      gender: str(item.gender),
    };
  });

  return {
    passportNumber: str(o.passportNumber),
    fatherName: str(o.fatherName),
    dateOfBirth: str(o.dateOfBirth),
    gender,
    maritalStatus,
    permanentAddress: str(o.permanentAddress),
    permanentCity: str(o.permanentCity),
    permanentState: str(o.permanentState),
    permanentZipCode: str(o.permanentZipCode),
    permanentContact1: str(o.permanentContact1),
    permanentContact2: str(o.permanentContact2),
    basicSalary: num(o.basicSalary),
    housingAllowance: num(o.housingAllowance),
    travelAllowance: num(o.travelAllowance),
    otherAllowances: num(o.otherAllowances),
    spouseName: str(o.spouseName),
    spouseDob: str(o.spouseDob),
    spouseMobile: str(o.spouseMobile),
    kids,
  };
}

export function readEmployeeProfileExtras(
  employeeSettings: unknown
): Record<string, EmployeeProfileExtra> {
  const root =
    employeeSettings &&
    typeof employeeSettings === "object" &&
    !Array.isArray(employeeSettings)
      ? (employeeSettings as Record<string, unknown>)
      : {};
  const map =
    root.employeeProfiles &&
    typeof root.employeeProfiles === "object" &&
    !Array.isArray(root.employeeProfiles)
      ? (root.employeeProfiles as Record<string, unknown>)
      : {};
  const out: Record<string, EmployeeProfileExtra> = {};
  for (const [id, val] of Object.entries(map)) {
    if (id.trim()) {
      out[id] = normalizeEmployeeProfileExtra(val);
    }
  }
  return out;
}

export function writeEmployeeProfileExtra(
  employeeSettings: unknown,
  employeeId: string,
  extra: Partial<EmployeeProfileExtra>
): Record<string, unknown> {
  const root =
    employeeSettings &&
    typeof employeeSettings === "object" &&
    !Array.isArray(employeeSettings)
      ? { ...(employeeSettings as Record<string, unknown>) }
      : {};
  const currentMap =
    root.employeeProfiles &&
    typeof root.employeeProfiles === "object" &&
    !Array.isArray(root.employeeProfiles)
      ? { ...(root.employeeProfiles as Record<string, unknown>) }
      : {};
  const existing = normalizeEmployeeProfileExtra(currentMap[employeeId]);
  const next = normalizeEmployeeProfileExtra({ ...existing, ...extra });
  currentMap[employeeId] = next;
  return {
    ...root,
    employeeProfiles: currentMap,
  };
}

export function removeEmployeeProfileExtra(
  employeeSettings: unknown,
  employeeId: string
): Record<string, unknown> {
  const root =
    employeeSettings &&
    typeof employeeSettings === "object" &&
    !Array.isArray(employeeSettings)
      ? { ...(employeeSettings as Record<string, unknown>) }
      : {};
  const currentMap =
    root.employeeProfiles &&
    typeof root.employeeProfiles === "object" &&
    !Array.isArray(root.employeeProfiles)
      ? { ...(root.employeeProfiles as Record<string, unknown>) }
      : {};
  delete currentMap[employeeId];
  return {
    ...root,
    employeeProfiles: currentMap,
  };
}

export async function ensureDefaultRoles(workspaceId: string) {
  const existing = await prisma.employeeRole.findMany({
    where: { workspaceId },
    orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
  });
  if (existing.length > 0) return existing;

  const fullPerms = buildEmptyPermissions(true);

  const accountantPerms = buildEmptyPermissions(false);
  accountantPerms.dashboard = { view: true, create: false, edit: false, delete: false, approve: false, export: true };
  accountantPerms.finance = { view: true, create: true, edit: true, delete: false, approve: true, export: true };
  accountantPerms.accounting = { view: true, create: true, edit: true, delete: false, approve: true, export: true };
  accountantPerms.sales = { view: true, create: false, edit: false, delete: false, approve: false, export: true };
  accountantPerms.purchases = { view: true, create: false, edit: false, delete: false, approve: false, export: true };
  accountantPerms.reports = { view: true, create: false, edit: false, delete: false, approve: false, export: true };
  accountantPerms.templates = { view: true, create: false, edit: false, delete: false, approve: false, export: true };

  const salesPerms = buildEmptyPermissions(false);
  salesPerms.dashboard = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
  salesPerms.sales = { view: true, create: true, edit: true, delete: false, approve: false, export: true };
  salesPerms.clients = { view: true, create: true, edit: true, delete: false, approve: false, export: true };
  salesPerms.inventory = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
  salesPerms.reports = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
  salesPerms.templates = { view: true, create: false, edit: false, delete: false, approve: false, export: false };

  const warehousePerms = buildEmptyPermissions(false);
  warehousePerms.dashboard = { view: true, create: false, edit: false, delete: false, approve: false, export: false };
  warehousePerms.inventory = { view: true, create: true, edit: true, delete: false, approve: true, export: true };
  warehousePerms.purchases = { view: true, create: true, edit: false, delete: false, approve: false, export: false };
  warehousePerms.reports = { view: true, create: false, edit: false, delete: false, approve: false, export: true };

  const seeds = [
    {
      workspaceId,
      name: "Administrator",
      nameAr: "مدير النظام",
      description: "Full access across all ERP modules, settings, and reports.",
      isSystem: true,
      isActive: true,
      permissions: fullPerms,
    },
    {
      workspaceId,
      name: "Accountant",
      nameAr: "محاسب",
      description: "Manage journals, chart of accounts, treasuries, expenses, and financial reports.",
      isSystem: true,
      isActive: true,
      permissions: accountantPerms,
    },
    {
      workspaceId,
      name: "Sales Representative",
      nameAr: "مندوب مبيعات",
      description: "Create sales invoices, estimates, clients, and track customer payments.",
      isSystem: true,
      isActive: true,
      permissions: salesPerms,
    },
    {
      workspaceId,
      name: "Warehouse Manager",
      nameAr: "أمين مستودع",
      description: "Manage products, requisitions, stocktakings, and warehouse transfers.",
      isSystem: true,
      isActive: true,
      permissions: warehousePerms,
    },
  ];

  await prisma.employeeRole.createMany({ data: seeds, skipDuplicates: true });
  return prisma.employeeRole.findMany({
    where: { workspaceId },
    orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
  });
}

export async function generateNextEmployeeCode(
  workspaceId: string,
  prefix = "EMP-",
  padding = 4
) {
  const count = await prisma.employee.count({ where: { workspaceId } });
  let seq = count + 1;
  while (seq < count + 500) {
    const candidate = `${prefix}${String(seq).padStart(padding, "0")}`;
    const exists = await prisma.employee.findUnique({
      where: { workspaceId_employeeCode: { workspaceId, employeeCode: candidate } },
      select: { id: true },
    });
    if (!exists) return candidate;
    seq += 1;
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
}

/**
 * Keeps Finance Settings (Employees Default Treasuries) & Inventory Settings
 * (Employee Warehouses) synchronized when an employee's defaults change.
 */
export async function syncEmployeeConnections(
  workspaceId: string,
  emp: {
    id: string;
    fullName: string;
    email: string | null;
    defaultTreasuryId: string | null;
    defaultWarehouseId: string | null;
  }
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { financeSettings: true, inventorySettings: true },
  });
  if (!ws) return;

  const financeRoot =
    ws.financeSettings && typeof ws.financeSettings === "object" && !Array.isArray(ws.financeSettings)
      ? ({ ...(ws.financeSettings as Record<string, unknown>) })
      : {};

  if (emp.defaultTreasuryId) {
    const treasury = await prisma.treasuryAccount.findUnique({
      where: { id: emp.defaultTreasuryId },
      select: { id: true, name: true },
    });
    if (treasury) {
      const prevList = Array.isArray(financeRoot["employees-default-treasuries"])
        ? (financeRoot["employees-default-treasuries"] as Array<Record<string, unknown>>)
        : [];
      const idx = prevList.findIndex(
        (r) => r.employeeId === emp.id || r.employeeName === emp.fullName
      );
      const entry = {
        id: idx >= 0 && typeof prevList[idx].id === "string" ? prevList[idx].id : `emp-tr-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.fullName,
        email: emp.email ?? "",
        defaultTreasuryId: treasury.id,
        defaultTreasuryName: treasury.name,
        canSwitchTreasury: idx >= 0 ? Boolean(prevList[idx].canSwitchTreasury ?? true) : true,
        restrictToDefaultTreasury: idx >= 0 ? Boolean(prevList[idx].restrictToDefaultTreasury ?? false) : false,
      };
      const nextList = [...prevList];
      if (idx >= 0) nextList[idx] = entry;
      else nextList.push(entry);
      financeRoot["employees-default-treasuries"] = nextList;
    }
  }

  const invRoot =
    ws.inventorySettings && typeof ws.inventorySettings === "object" && !Array.isArray(ws.inventorySettings)
      ? ({ ...(ws.inventorySettings as Record<string, unknown>) })
      : {};

  if (emp.defaultWarehouseId) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: emp.defaultWarehouseId },
      select: { id: true, name: true },
    });
    if (wh) {
      const prevList = Array.isArray(invRoot["employee-warehouses"])
        ? (invRoot["employee-warehouses"] as Array<Record<string, unknown>>)
        : [];
      const idx = prevList.findIndex(
        (r) => r.employeeId === emp.id || r.employeeName === emp.fullName
      );
      const entry = {
        id: idx >= 0 && typeof prevList[idx].id === "string" ? prevList[idx].id : `emp-wh-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.fullName,
        warehouseId: wh.id,
        warehouseName: wh.name,
        accessLevel: idx >= 0 && typeof prevList[idx].accessLevel === "string" ? prevList[idx].accessLevel : "FULL_ACCESS",
      };
      const nextList = [...prevList];
      if (idx >= 0) nextList[idx] = entry;
      else nextList.push(entry);
      invRoot["employee-warehouses"] = nextList;
    }
  }

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      financeSettings: financeRoot as never,
      inventorySettings: invRoot as never,
    },
  });
}

export async function logActivity(params: {
  workspaceId: string;
  module: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel: string;
  actorName?: string;
  amount?: number | null;
  currency?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        workspaceId: params.workspaceId,
        module: params.module,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        entityLabel: params.entityLabel,
        actorName: params.actorName || "System",
        amount: typeof params.amount === "number" ? params.amount : null,
        currency: params.currency ?? null,
        details: params.details ? (params.details as never) : undefined,
      },
    });
  } catch {
    // Non-blocking audit log
  }
}
