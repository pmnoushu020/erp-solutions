export interface EmployeePayProfile {
  employeeId: string;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowance: number;
  gosiDeductionPct: number;
  otherDeduction: number;
  paymentMethod: "BANK_TRANSFER" | "CASH" | "CHEQUE";
  costCenterId: string | null;
  notes: string;
}

export interface PayRunItem {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  fullNameAr: string | null;
  department: string | null;
  basicSalary: number;
  allowances: number;
  overtime: number;
  deductions: number;
  netPay: number;
  paidAmount: number;
}

export interface PayRunRecord {
  id: string;
  runNumber: string;
  month: string; // YYYY-MM
  title: string;
  payDate: string; // YYYY-MM-DD
  status: "DRAFT" | "APPROVED" | "PAID";
  items: PayRunItem[];
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  totalPaid: number;
  journalEntryId: string | null;
  notes: string;
  createdAt: string;
}

export type EmployeePaymentType =
  | "SALARY"
  | "ADVANCE"
  | "BONUS"
  | "CLAIM_REIMBURSEMENT"
  | "END_OF_SERVICE";

export interface EmployeePaymentRecord {
  id: string;
  paymentNumber: string;
  employeeId: string;
  beneficiaryId: string | null;
  payRunId: string | null;
  claimId: string | null;
  treasuryAccountId: string | null;
  costCenterId: string | null;
  paymentType: EmployeePaymentType;
  amount: number;
  currency: string;
  paymentDate: string;
  paymentMethod: "BANK_TRANSFER" | "CASH" | "CHEQUE";
  referenceNo: string;
  notes: string;
  status: "COMPLETED" | "VOID";
  createdAt: string;
}

export interface EmployeeClaimRecord {
  id: string;
  claimNumber: string;
  employeeId: string;
  claimDate: string;
  category: string;
  description: string;
  amount: number;
  currency: string;
  costCenterId: string | null;
  status: "PENDING" | "APPROVED" | "PAID" | "REJECTED";
  receiptRef: string;
  notes: string;
  paymentId: string | null;
  createdAt: string;
}

export interface BeneficiaryRecord {
  id: string;
  employeeId: string;
  name: string;
  nameAr: string;
  relationship: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  iban: string;
  swiftCode: string;
  phone: string;
  notes: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface HrPayrollState {
  payProfiles: Record<string, EmployeePayProfile>;
  payRuns: PayRunRecord[];
  payments: EmployeePaymentRecord[];
  claims: EmployeeClaimRecord[];
  beneficiaries: BeneficiaryRecord[];
}

function asObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export function roundAmount(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function defaultPayProfile(employeeId: string, baseSalary = 0): EmployeePayProfile {
  return {
    employeeId,
    basicSalary: roundAmount(Math.max(0, baseSalary)),
    housingAllowance: 0,
    transportAllowance: 0,
    otherAllowance: 0,
    gosiDeductionPct: 0,
    otherDeduction: 0,
    paymentMethod: "BANK_TRANSFER",
    costCenterId: null,
    notes: "",
  };
}

export function normalizePayProfile(
  employeeId: string,
  raw: unknown,
  fallbackSalary = 0
): EmployeePayProfile {
  const obj = asObj(raw);
  const methodRaw = typeof obj.paymentMethod === "string" ? obj.paymentMethod.toUpperCase() : "";
  const paymentMethod =
    methodRaw === "CASH" || methodRaw === "CHEQUE" ? methodRaw : "BANK_TRANSFER";

  const basicSalary =
    obj.basicSalary !== undefined
      ? roundAmount(Math.max(0, Number(obj.basicSalary) || 0))
      : roundAmount(Math.max(0, fallbackSalary));

  return {
    employeeId,
    basicSalary,
    housingAllowance: roundAmount(Math.max(0, Number(obj.housingAllowance) || 0)),
    transportAllowance: roundAmount(Math.max(0, Number(obj.transportAllowance) || 0)),
    otherAllowance: roundAmount(Math.max(0, Number(obj.otherAllowance) || 0)),
    gosiDeductionPct: roundAmount(
      Math.min(100, Math.max(0, Number(obj.gosiDeductionPct) || 0))
    ),
    otherDeduction: roundAmount(Math.max(0, Number(obj.otherDeduction) || 0)),
    paymentMethod,
    costCenterId:
      typeof obj.costCenterId === "string" && obj.costCenterId.trim()
        ? obj.costCenterId.trim()
        : null,
    notes: typeof obj.notes === "string" ? obj.notes.trim() : "",
  };
}

export function computePayProfileTotals(profile: EmployeePayProfile) {
  const allowances = roundAmount(
    profile.housingAllowance + profile.transportAllowance + profile.otherAllowance
  );
  const grossSalary = roundAmount(profile.basicSalary + allowances);
  const gosiAmount = roundAmount((profile.basicSalary * profile.gosiDeductionPct) / 100);
  const totalDeductions = roundAmount(gosiAmount + profile.otherDeduction);
  const netSalary = roundAmount(Math.max(0, grossSalary - totalDeductions));
  return {
    allowances,
    grossSalary,
    gosiAmount,
    totalDeductions,
    netSalary,
  };
}

export function readHrPayrollState(employeeSettings: unknown): HrPayrollState {
  const root = asObj(employeeSettings);
  const hr = asObj(root.hrPayroll);

  const rawProfiles = asObj(hr.payProfiles);
  const payProfiles: Record<string, EmployeePayProfile> = {};
  for (const [empId, val] of Object.entries(rawProfiles)) {
    if (empId.trim()) {
      payProfiles[empId] = normalizePayProfile(empId, val);
    }
  }

  return {
    payProfiles,
    payRuns: Array.isArray(hr.payRuns) ? (hr.payRuns as PayRunRecord[]) : [],
    payments: Array.isArray(hr.payments) ? (hr.payments as EmployeePaymentRecord[]) : [],
    claims: Array.isArray(hr.claims) ? (hr.claims as EmployeeClaimRecord[]) : [],
    beneficiaries: Array.isArray(hr.beneficiaries)
      ? (hr.beneficiaries as BeneficiaryRecord[])
      : [],
  };
}

export function writeHrPayrollState(
  employeeSettings: unknown,
  nextState: HrPayrollState
): Record<string, unknown> {
  const root = asObj(employeeSettings);
  return {
    ...root,
    hrPayroll: nextState,
  };
}
