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
  bankCountry: string;
  payoutCurrency: string;
  bankName: string;
  bankBranchName: string;
  bankAddress: string;
  accountHolder: string;
  accountNumber: string;
  iban: string;
  swiftCode: string;
  routingCode: string;
  nationalId: string;
  email: string;
  phone: string;
  notes: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface StaffBankExtra {
  bankCountry: string;
  payoutCurrency: string;
  bankBranchName: string;
  routingCode: string;
}

export interface HrPayrollState {
  payProfiles: Record<string, EmployeePayProfile>;
  payRuns: PayRunRecord[];
  payments: EmployeePaymentRecord[];
  claims: EmployeeClaimRecord[];
  beneficiaries: BeneficiaryRecord[];
  staffBankExtras: Record<string, StaffBankExtra>;
}

export const BANK_COUNTRIES: Array<{
  code: string;
  labelEn: string;
  labelAr: string;
  defaultCurrency: string;
  routingLabelEn: string;
  routingLabelAr: string;
  routingPlaceholder: string;
}> = [
  {
    code: "SA",
    labelEn: "Saudi Arabia",
    labelAr: "المملكة العربية السعودية",
    defaultCurrency: "SAR",
    routingLabelEn: "Bank / Branch Code (Optional)",
    routingLabelAr: "رمز البنك / الفرع (اختياري)",
    routingPlaceholder: "Optional SAMA bank code",
  },
  {
    code: "AE",
    labelEn: "United Arab Emirates",
    labelAr: "الإمارات العربية المتحدة",
    defaultCurrency: "AED",
    routingLabelEn: "Bank / Routing Code (Optional)",
    routingLabelAr: "رمز التوجيه البنكي (اختياري)",
    routingPlaceholder: "Optional WPS agent code",
  },
  {
    code: "IN",
    labelEn: "India",
    labelAr: "الهند",
    defaultCurrency: "INR",
    routingLabelEn: "IFSC Code",
    routingLabelAr: "رمز IFSC",
    routingPlaceholder: "e.g. HDFC0001234",
  },
  {
    code: "US",
    labelEn: "United States",
    labelAr: "الولايات المتحدة",
    defaultCurrency: "USD",
    routingLabelEn: "ABA / Routing Number",
    routingLabelAr: "رقم التوجيه (ABA)",
    routingPlaceholder: "9-digit routing number",
  },
  {
    code: "GB",
    labelEn: "United Kingdom",
    labelAr: "المملكة المتحدة",
    defaultCurrency: "GBP",
    routingLabelEn: "Sort Code",
    routingLabelAr: "رمز الفرز (Sort Code)",
    routingPlaceholder: "e.g. 20-00-00",
  },
  {
    code: "EG",
    labelEn: "Egypt",
    labelAr: "مصر",
    defaultCurrency: "EGP",
    routingLabelEn: "Bank / Branch Code (Optional)",
    routingLabelAr: "رمز البنك / الفرع",
    routingPlaceholder: "Optional clearing code",
  },
  {
    code: "PK",
    labelEn: "Pakistan",
    labelAr: "باكستان",
    defaultCurrency: "PKR",
    routingLabelEn: "Branch Code (Optional)",
    routingLabelAr: "رمز الفرع",
    routingPlaceholder: "4-digit branch code",
  },
  {
    code: "PH",
    labelEn: "Philippines",
    labelAr: "الفلبين",
    defaultCurrency: "PHP",
    routingLabelEn: "BRSTN / Bank Code (Optional)",
    routingLabelAr: "رمز البنك",
    routingPlaceholder: "Optional bank routing code",
  },
  {
    code: "OTHER",
    labelEn: "Other Country",
    labelAr: "دولة أخرى",
    defaultCurrency: "USD",
    routingLabelEn: "Routing / IFSC / Sort Code",
    routingLabelAr: "رمز التوجيه / IFSC / Sort",
    routingPlaceholder: "Local clearing / branch code",
  },
];

export function getRoutingCodeMeta(countryCode: string | null | undefined) {
  const code = (countryCode || "SA").toUpperCase();
  return (
    BANK_COUNTRIES.find((c) => c.code === code) ?? BANK_COUNTRIES[0]
  );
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
      ? (hr.beneficiaries as BeneficiaryRecord[]).map((b) => ({
          ...b,
          bankCountry: b.bankCountry || "SA",
          payoutCurrency: b.payoutCurrency || "SAR",
          bankBranchName: b.bankBranchName || "",
          bankAddress: b.bankAddress || "",
          routingCode: b.routingCode || "",
          nationalId: b.nationalId || "",
          email: b.email || "",
        }))
      : [],
    staffBankExtras: Object.fromEntries(
      Object.entries(asObj(hr.staffBankExtras)).map(([k, v]) => {
        const o = asObj(v);
        return [
          k,
          {
            bankCountry:
              typeof o.bankCountry === "string" && o.bankCountry ? o.bankCountry : "SA",
            payoutCurrency:
              typeof o.payoutCurrency === "string" && o.payoutCurrency
                ? o.payoutCurrency
                : "SAR",
            bankBranchName:
              typeof o.bankBranchName === "string" ? o.bankBranchName : "",
            routingCode: typeof o.routingCode === "string" ? o.routingCode : "",
          } satisfies StaffBankExtra,
        ];
      })
    ),
  };
}

export function writeStaffBankExtra(
  employeeSettings: unknown,
  employeeId: string,
  extra: Partial<StaffBankExtra>
): Record<string, unknown> {
  const hr = readHrPayrollState(employeeSettings);
  const current = hr.staffBankExtras[employeeId] ?? {
    bankCountry: "SA",
    payoutCurrency: "SAR",
    bankBranchName: "",
    routingCode: "",
  };
  const nextExtra: StaffBankExtra = {
    bankCountry: extra.bankCountry ?? current.bankCountry,
    payoutCurrency: extra.payoutCurrency ?? current.payoutCurrency,
    bankBranchName: extra.bankBranchName ?? current.bankBranchName,
    routingCode: extra.routingCode ?? current.routingCode,
  };
  return writeHrPayrollState(employeeSettings, {
    ...hr,
    staffBankExtras: {
      ...hr.staffBankExtras,
      [employeeId]: nextExtra,
    },
  });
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
