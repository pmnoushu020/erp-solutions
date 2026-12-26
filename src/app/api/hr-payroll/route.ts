import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { logActivity, readEmployeeSettings } from "@/lib/employees";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import {
  computePayProfileTotals,
  normalizePayProfile,
  readHrPayrollState,
  roundAmount,
  writeHrPayrollState,
  type BeneficiaryRecord,
  type EmployeeClaimRecord,
  type EmployeePaymentRecord,
  type EmployeePaymentType,
  type PayRunItem,
  type PayRunRecord,
} from "@/lib/hr-payroll";

function moduleDisabledResponse() {
  return NextResponse.json(
    {
      error:
        "HR & Payroll is a Premium SaaS add-on that is not enabled for this workspace. Enable it in Settings → Apps Manager.",
      code: "MODULE_DISABLED",
    },
    { status: 403 }
  );
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !workspace.enabledModules.includes("hr.payroll")) {
      return moduleDisabledResponse();
    }

    const [employees, treasuries, costCenters] = await Promise.all([
      prisma.employee.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ employeeCode: "asc" }],
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          fullNameAr: true,
          jobTitle: true,
          department: true,
          branch: true,
          employmentType: true,
          status: true,
          salary: true,
          currency: true,
          nationalId: true,
          email: true,
          bankName: true,
          bankAccountHolder: true,
          bankAccountNumber: true,
          bankIban: true,
          bankSwiftCode: true,
          phone: true,
          mobile: true,
          defaultTreasuryId: true,
        },
      }),
      prisma.treasuryAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          nameAr: true,
          type: true,
          currency: true,
          currentBalance: true,
        },
      }),
      prisma.costCenter.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true },
      }),
    ]);

    const state = readHrPayrollState(workspace.employeeSettings);
    const empSettings = readEmployeeSettings(workspace.employeeSettings);

    // Ensure every employee has a normalized pay profile (defaulting basicSalary from Employee.salary)
    const normalizedProfiles = { ...state.payProfiles };
    for (const emp of employees) {
      if (!normalizedProfiles[emp.id]) {
        normalizedProfiles[emp.id] = normalizePayProfile(
          emp.id,
          undefined,
          Number(emp.salary)
        );
      }
    }

    return NextResponse.json({
      state: {
        ...state,
        payProfiles: normalizedProfiles,
      },
      employees: employees.map((e) => ({
        ...e,
        salary: Number(e.salary),
        bankCountry: state.staffBankExtras[e.id]?.bankCountry ?? "SA",
        bankBranchName: state.staffBankExtras[e.id]?.bankBranchName ?? "",
        routingCode: state.staffBankExtras[e.id]?.routingCode ?? "",
      })),
      treasuries: treasuries.map((t) => ({
        ...t,
        currentBalance: Number(t.currentBalance),
      })),
      costCenters,
      departmentCodes: empSettings.departmentCodes,
      currency: workspace.defaultCurrency || "SAR",
      workspaceName: workspace.name,
      workspaceNameAr: workspace.nameAr,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load HR & Payroll data");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !workspace.enabledModules.includes("hr.payroll")) {
      return moduleDisabledResponse();
    }

    const body = await request.json();
    const resource = String(body.resource || "");
    const state = readHrPayrollState(workspace.employeeSettings);
    const empSettings = readEmployeeSettings(workspace.employeeSettings);
    const currency = workspace.defaultCurrency || "SAR";

    if (resource === "pay-profile") {
      const employeeId = cleanOptionalString(body.employeeId);
      if (!employeeId) {
        return NextResponse.json(
          { error: "Employee is required." },
          { status: 400 }
        );
      }
      const emp = await prisma.employee.findFirst({
        where: { id: employeeId, workspaceId: workspace.id },
      });
      if (!emp) {
        return NextResponse.json(
          { error: "Employee not found." },
          { status: 404 }
        );
      }

      const profile = normalizePayProfile(employeeId, body, Number(emp.salary));
      const nextState = {
        ...state,
        payProfiles: {
          ...state.payProfiles,
          [employeeId]: profile,
        },
      };

      await prisma.$transaction([
        prisma.employee.update({
          where: { id: employeeId },
          data: { salary: profile.basicSalary },
        }),
        prisma.workspace.update({
          where: { id: workspace.id },
          data: {
            employeeSettings: writeHrPayrollState(
              workspace.employeeSettings,
              nextState
            ) as never,
          },
        }),
      ]);

      await logActivity({
        workspaceId: workspace.id,
        module: "EMPLOYEES",
        action: "PAYROLL_PROFILE",
        entityType: "Employee",
        entityId: emp.id,
        entityLabel: `${emp.employeeCode} - ${emp.fullName}`,
        actorName: auth.user.fullName,
      });

      return NextResponse.json({ profile });
    }

    if (resource === "pay-run") {
      const month =
        cleanOptionalString(body.month) || new Date().toISOString().slice(0, 7);
      const title =
        cleanOptionalString(body.title) || `Payroll ${month}`;
      const payDate =
        cleanOptionalString(body.payDate) || new Date().toISOString().slice(0, 10);

      const activeEmployees = await prisma.employee.findMany({
        where: { workspaceId: workspace.id, status: "ACTIVE" },
        orderBy: [{ employeeCode: "asc" }],
      });

      if (activeEmployees.length === 0) {
        return NextResponse.json(
          { error: "No active employees found to generate a pay run." },
          { status: 400 }
        );
      }

      const overridesMap = new Map<
        string,
        { overtime?: number; extraDeduction?: number }
      >();
      if (Array.isArray(body.adjustments)) {
        for (const adj of body.adjustments) {
          if (adj && typeof adj === "object" && typeof adj.employeeId === "string") {
            overridesMap.set(adj.employeeId, {
              overtime: roundAmount(Math.max(0, Number(adj.overtime) || 0)),
              extraDeduction: roundAmount(
                Math.max(0, Number(adj.extraDeduction) || 0)
              ),
            });
          }
        }
      }

      const selectedIds = Array.isArray(body.employeeIds)
        ? new Set(body.employeeIds.filter((id: unknown) => typeof id === "string"))
        : null;

      const items: PayRunItem[] = activeEmployees
        .filter((e) => !selectedIds || selectedIds.has(e.id))
        .map((emp) => {
          const prof =
            state.payProfiles[emp.id] ??
            normalizePayProfile(emp.id, undefined, Number(emp.salary));
          const totals = computePayProfileTotals(prof);
          const adj = overridesMap.get(emp.id);
          const overtime = adj?.overtime ?? 0;
          const extraDed = adj?.extraDeduction ?? 0;
          const deductions = roundAmount(totals.totalDeductions + extraDed);
          const netPay = roundAmount(
            Math.max(0, totals.grossSalary + overtime - deductions)
          );
          return {
            employeeId: emp.id,
            employeeCode: emp.employeeCode,
            fullName: emp.fullName,
            fullNameAr: emp.fullNameAr,
            department: emp.department,
            basicSalary: prof.basicSalary,
            allowances: totals.allowances,
            overtime,
            deductions,
            netPay,
            paidAmount: 0,
          };
        });

      const totalGross = roundAmount(
        items.reduce((s, i) => s + i.basicSalary + i.allowances + i.overtime, 0)
      );
      const totalDeductions = roundAmount(
        items.reduce((s, i) => s + i.deductions, 0)
      );
      const totalNet = roundAmount(items.reduce((s, i) => s + i.netPay, 0));

      const nextIndex = state.payRuns.length + 1;
      const runNumber = `PR-${month.replace("-", "")}-${String(nextIndex).padStart(3, "0")}`;

      const payRun: PayRunRecord = {
        id: `pr-${Date.now().toString(36)}`,
        runNumber,
        month,
        title,
        payDate,
        status: "DRAFT",
        items,
        totalGross,
        totalDeductions,
        totalNet,
        totalPaid: 0,
        journalEntryId: null,
        notes: cleanOptionalString(body.notes) || "",
        createdAt: new Date().toISOString(),
      };

      const nextState = {
        ...state,
        payRuns: [payRun, ...state.payRuns],
      };

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(
            workspace.employeeSettings,
            nextState
          ) as never,
        },
      });

      await logActivity({
        workspaceId: workspace.id,
        module: "EMPLOYEES",
        action: "PAY_RUN_CREATE",
        entityType: "PayRun",
        entityId: payRun.id,
        entityLabel: `${payRun.runNumber} (${items.length} staff)`,
        actorName: auth.user.fullName,
      });

      return NextResponse.json({ payRun }, { status: 201 });
    }

    if (resource === "payment") {
      const employeeId = cleanOptionalString(body.employeeId);
      const amount = roundAmount(Number(body.amount));
      if (!employeeId || amount <= 0) {
        return NextResponse.json(
          { error: "Employee and positive payment amount are required." },
          { status: 400 }
        );
      }

      const emp = await prisma.employee.findFirst({
        where: { id: employeeId, workspaceId: workspace.id },
      });
      if (!emp) {
        return NextResponse.json(
          { error: "Employee not found." },
          { status: 404 }
        );
      }

      const treasuryAccountId = cleanOptionalString(body.treasuryAccountId);
      const payRunId = cleanOptionalString(body.payRunId);
      const claimId = cleanOptionalString(body.claimId);
      const beneficiaryId = cleanOptionalString(body.beneficiaryId);
      const costCenterId = cleanOptionalString(body.costCenterId);

      const validTypes = new Set<EmployeePaymentType>([
        "SALARY",
        "ADVANCE",
        "BONUS",
        "CLAIM_REIMBURSEMENT",
        "END_OF_SERVICE",
      ]);
      const rawType = String(body.paymentType || "SALARY").toUpperCase();
      const paymentType: EmployeePaymentType = validTypes.has(
        rawType as EmployeePaymentType
      )
        ? (rawType as EmployeePaymentType)
        : "SALARY";

      const rawMethod = String(body.paymentMethod || "BANK_TRANSFER").toUpperCase();
      const paymentMethod =
        rawMethod === "CASH" || rawMethod === "CHEQUE"
          ? rawMethod
          : "BANK_TRANSFER";

      const paymentNumber = `EP-${String(state.payments.length + 1).padStart(4, "0")}`;
      const payment: EmployeePaymentRecord = {
        id: `ep-${Date.now().toString(36)}`,
        paymentNumber,
        employeeId,
        beneficiaryId,
        payRunId,
        claimId,
        treasuryAccountId,
        costCenterId,
        paymentType,
        amount,
        currency,
        paymentDate:
          cleanOptionalString(body.paymentDate) ||
          new Date().toISOString().slice(0, 10),
        paymentMethod,
        referenceNo: cleanOptionalString(body.referenceNo) || "",
        notes: cleanOptionalString(body.notes) || "",
        status: "COMPLETED",
        createdAt: new Date().toISOString(),
      };

      const nextPayRuns = state.payRuns.map((pr) => {
        if (pr.id !== payRunId) return pr;
        let appliedToItem = false;
        const nextItems = pr.items.map((it) => {
          if (it.employeeId === employeeId) {
            appliedToItem = true;
            return { ...it, paidAmount: roundAmount(it.paidAmount + amount) };
          }
          return it;
        });
        const totalPaid = roundAmount(
          appliedToItem
            ? nextItems.reduce((s, i) => s + i.paidAmount, 0)
            : pr.totalPaid + amount
        );
        return {
          ...pr,
          items: nextItems,
          totalPaid,
          status: totalPaid >= pr.totalNet ? ("PAID" as const) : pr.status,
        };
      });

      const nextClaims = state.claims.map((cl) =>
        cl.id === claimId
          ? { ...cl, status: "PAID" as const, paymentId: payment.id }
          : cl
      );

      const nextState = {
        ...state,
        payRuns: nextPayRuns,
        payments: [payment, ...state.payments],
        claims: nextClaims,
      };

      await prisma.$transaction(async (tx) => {
        if (treasuryAccountId) {
          await tx.treasuryAccount.updateMany({
            where: { id: treasuryAccountId, workspaceId: workspace.id },
            data: { currentBalance: { decrement: amount } },
          });
        }
        await tx.workspace.update({
          where: { id: workspace.id },
          data: {
            employeeSettings: writeHrPayrollState(
              workspace.employeeSettings,
              nextState
            ) as never,
          },
        });
      });

      await logActivity({
        workspaceId: workspace.id,
        module: "EMPLOYEES",
        action: "EMPLOYEE_PAYMENT",
        entityType: "EmployeePayment",
        entityId: payment.id,
        entityLabel: `${payment.paymentNumber} - ${emp.fullName} (${amount} ${currency})`,
        actorName: auth.user.fullName,
      });

      return NextResponse.json({ payment }, { status: 201 });
    }

    if (resource === "claim") {
      const employeeId = cleanOptionalString(body.employeeId);
      const description = cleanOptionalString(body.description);
      const amount = roundAmount(Number(body.amount));
      if (!employeeId || !description || amount <= 0) {
        return NextResponse.json(
          { error: "Employee, description, and positive amount are required." },
          { status: 400 }
        );
      }

      const claimNumber = `CLM-${String(state.claims.length + 1).padStart(4, "0")}`;
      const claim: EmployeeClaimRecord = {
        id: `clm-${Date.now().toString(36)}`,
        claimNumber,
        employeeId,
        claimDate:
          cleanOptionalString(body.claimDate) ||
          new Date().toISOString().slice(0, 10),
        category: cleanOptionalString(body.category) || "Travel",
        description,
        amount,
        currency,
        costCenterId: cleanOptionalString(body.costCenterId),
        status: "PENDING",
        receiptRef: cleanOptionalString(body.receiptRef) || "",
        notes: cleanOptionalString(body.notes) || "",
        paymentId: null,
        createdAt: new Date().toISOString(),
      };

      const nextState = {
        ...state,
        claims: [claim, ...state.claims],
      };

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(
            workspace.employeeSettings,
            nextState
          ) as never,
        },
      });

      await logActivity({
        workspaceId: workspace.id,
        module: "EMPLOYEES",
        action: "CLAIM_CREATE",
        entityType: "EmployeeClaim",
        entityId: claim.id,
        entityLabel: `${claim.claimNumber} (${amount} ${currency})`,
        actorName: auth.user.fullName,
      });

      return NextResponse.json({ claim }, { status: 201 });
    }

    if (resource === "beneficiary") {
      const employeeId = cleanOptionalString(body.employeeId);
      const name = cleanOptionalString(body.name);
      if (!employeeId || !name) {
        return NextResponse.json(
          { error: "Employee and beneficiary name are required." },
          { status: 400 }
        );
      }

      const isDefault = Boolean(body.isDefault);
      const beneficiary: BeneficiaryRecord = {
        id: `ben-${Date.now().toString(36)}`,
        employeeId,
        name,
        nameAr: cleanOptionalString(body.nameAr) || "",
        relationship: cleanOptionalString(body.relationship) || "Self",
        bankCountry: cleanOptionalString(body.bankCountry) || "SA",
        payoutCurrency: cleanOptionalString(body.payoutCurrency) || currency,
        bankName: cleanOptionalString(body.bankName) || "",
        bankBranchName: cleanOptionalString(body.bankBranchName) || "",
        bankAddress: cleanOptionalString(body.bankAddress) || "",
        accountHolder: cleanOptionalString(body.accountHolder) || name,
        accountNumber: cleanOptionalString(body.accountNumber) || "",
        iban: cleanOptionalString(body.iban) || "",
        swiftCode: cleanOptionalString(body.swiftCode) || "",
        routingCode: cleanOptionalString(body.routingCode) || "",
        nationalId: cleanOptionalString(body.nationalId) || "",
        email: cleanOptionalString(body.email) || "",
        phone: cleanOptionalString(body.phone) || "",
        notes: cleanOptionalString(body.notes) || "",
        isDefault,
        isActive: body.isActive !== false,
        createdAt: new Date().toISOString(),
      };

      const nextBeneficiaries = [
        beneficiary,
        ...state.beneficiaries.map((b) =>
          isDefault && b.employeeId === employeeId ? { ...b, isDefault: false } : b
        ),
      ];

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(workspace.employeeSettings, {
            ...state,
            beneficiaries: nextBeneficiaries,
          }) as never,
        },
      });

      return NextResponse.json({ beneficiary }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown HR & Payroll resource." }, { status: 400 });
  } catch (error) {
    return handleApiError(error, "Failed to save HR & Payroll record");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !workspace.enabledModules.includes("hr.payroll")) {
      return moduleDisabledResponse();
    }

    const body = await request.json();
    const resource = String(body.resource || "");
    const id = cleanOptionalString(body.id);
    if (!id) {
      return NextResponse.json({ error: "Record id is required." }, { status: 400 });
    }

    const state = readHrPayrollState(workspace.employeeSettings);
    const empSettings = readEmployeeSettings(workspace.employeeSettings);

    if (resource === "pay-run") {
      const target = state.payRuns.find((p) => p.id === id);
      if (!target) {
        return NextResponse.json({ error: "Pay run not found." }, { status: 404 });
      }
      const nextStatus =
        body.status === "APPROVED" || body.status === "PAID" || body.status === "DRAFT"
          ? body.status
          : target.status;

      let journalEntryId = target.journalEntryId;

      // Post balanced payroll journal entry when approving for the first time
      if (nextStatus === "APPROVED" && !journalEntryId && target.totalNet > 0) {
        await ensureStarterChartOfAccounts(workspace.id);
        const accounts = await prisma.chartAccount.findMany({
          where: { workspaceId: workspace.id, isActive: true, isGroup: false },
          orderBy: [{ code: "asc" }],
        });
        const expAcc =
          accounts.find(
            (a) =>
              a.accountType === "EXPENSE" &&
              /salar|payroll|wage|staff/i.test(a.name)
          ) || accounts.find((a) => a.accountType === "EXPENSE");
        const liabOrCashAcc =
          accounts.find(
            (a) =>
              a.accountType === "LIABILITY" &&
              /salar|payroll|payable|accrued/i.test(a.name)
          ) ||
          accounts.find((a) => a.accountType === "LIABILITY") ||
          accounts.find((a) => a.accountType === "ASSET");

        if (expAcc && liabOrCashAcc) {
          const jrn = await prisma.journalEntry.create({
            data: {
              workspaceId: workspace.id,
              entryNumber: `JRN-${target.runNumber}`,
              entryDate: new Date(target.payDate || new Date()),
              currency: workspace.defaultCurrency || "SAR",
              referenceNo: target.runNumber,
              sourceType: "PAYROLL",
              description: `${target.title} (${target.items.length} employees)`,
              status: "POSTED",
              totalDebit: target.totalNet,
              totalCredit: target.totalNet,
              lines: {
                create: [
                  {
                    accountId: expAcc.id,
                    description: `Payroll Expense — ${target.title}`,
                    debit: target.totalNet,
                    credit: 0,
                  },
                  {
                    accountId: liabOrCashAcc.id,
                    description: `Payroll Payable — ${target.title}`,
                    debit: 0,
                    credit: target.totalNet,
                  },
                ],
              },
            },
          });
          journalEntryId = jrn.id;
        }
      }

      const nextState = {
        ...state,
        payRuns: state.payRuns.map((pr) =>
          pr.id === id ? { ...pr, status: nextStatus, journalEntryId } : pr
        ),
      };

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(
            workspace.employeeSettings,
            nextState
          ) as never,
        },
      });

      return NextResponse.json({
        payRun: nextState.payRuns.find((p) => p.id === id),
      });
    }

    if (resource === "claim") {
      const target = state.claims.find((c) => c.id === id);
      if (!target) {
        return NextResponse.json({ error: "Claim not found." }, { status: 404 });
      }
      const nextStatus =
        body.status === "APPROVED" ||
        body.status === "REJECTED" ||
        body.status === "PAID" ||
        body.status === "PENDING"
          ? body.status
          : target.status;

      const nextState = {
        ...state,
        claims: state.claims.map((c) =>
          c.id === id ? { ...c, status: nextStatus } : c
        ),
      };

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(
            workspace.employeeSettings,
            nextState
          ) as never,
        },
      });

      return NextResponse.json({
        claim: nextState.claims.find((c) => c.id === id),
      });
    }

    if (resource === "beneficiary") {
      const target = state.beneficiaries.find((b) => b.id === id);
      if (!target) {
        return NextResponse.json(
          { error: "Beneficiary not found." },
          { status: 404 }
        );
      }
      const isDefault =
        body.isDefault !== undefined ? Boolean(body.isDefault) : target.isDefault;
      const nextBeneficiaries = state.beneficiaries.map((b) => {
        if (b.id === id) {
          return {
            ...b,
            name: cleanOptionalString(body.name) ?? b.name,
            nameAr:
              body.nameAr !== undefined ? String(body.nameAr).trim() : b.nameAr,
            relationship:
              cleanOptionalString(body.relationship) ?? b.relationship,
            bankCountry:
              body.bankCountry !== undefined
                ? String(body.bankCountry).trim() || "SA"
                : b.bankCountry,
            payoutCurrency:
              body.payoutCurrency !== undefined
                ? String(body.payoutCurrency).trim() || "SAR"
                : b.payoutCurrency,
            bankName:
              body.bankName !== undefined ? String(body.bankName).trim() : b.bankName,
            bankBranchName:
              body.bankBranchName !== undefined
                ? String(body.bankBranchName).trim()
                : b.bankBranchName,
            bankAddress:
              body.bankAddress !== undefined
                ? String(body.bankAddress).trim()
                : b.bankAddress,
            accountHolder:
              body.accountHolder !== undefined
                ? String(body.accountHolder).trim()
                : b.accountHolder,
            accountNumber:
              body.accountNumber !== undefined
                ? String(body.accountNumber).trim()
                : b.accountNumber,
            iban: body.iban !== undefined ? String(body.iban).trim() : b.iban,
            swiftCode:
              body.swiftCode !== undefined ? String(body.swiftCode).trim() : b.swiftCode,
            routingCode:
              body.routingCode !== undefined
                ? String(body.routingCode).trim()
                : b.routingCode,
            nationalId:
              body.nationalId !== undefined
                ? String(body.nationalId).trim()
                : b.nationalId,
            email: body.email !== undefined ? String(body.email).trim() : b.email,
            phone: body.phone !== undefined ? String(body.phone).trim() : b.phone,
            notes: body.notes !== undefined ? String(body.notes).trim() : b.notes,
            isDefault,
            isActive:
              body.isActive !== undefined ? Boolean(body.isActive) : b.isActive,
          };
        }
        if (isDefault && b.employeeId === target.employeeId) {
          return { ...b, isDefault: false };
        }
        return b;
      });

      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          employeeSettings: writeHrPayrollState(workspace.employeeSettings, {
            ...state,
            beneficiaries: nextBeneficiaries,
          }) as never,
        },
      });

      return NextResponse.json({
        beneficiary: nextBeneficiaries.find((b) => b.id === id),
      });
    }

    return NextResponse.json({ error: "Unknown HR & Payroll resource." }, { status: 400 });
  } catch (error) {
    return handleApiError(error, "Failed to update HR & Payroll record");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !workspace.enabledModules.includes("hr.payroll")) {
      return moduleDisabledResponse();
    }

    const { searchParams } = new URL(request.url);
    const resource = searchParams.get("resource") || "";
    const id = (searchParams.get("id") || "").trim();
    if (!resource || !id) {
      return NextResponse.json(
        { error: "Resource and id are required." },
        { status: 400 }
      );
    }

    const state = readHrPayrollState(workspace.employeeSettings);
    const empSettings = readEmployeeSettings(workspace.employeeSettings);
    let nextState = state;

    if (resource === "pay-run") {
      nextState = { ...state, payRuns: state.payRuns.filter((p) => p.id !== id) };
    } else if (resource === "claim") {
      nextState = { ...state, claims: state.claims.filter((c) => c.id !== id) };
    } else if (resource === "beneficiary") {
      nextState = {
        ...state,
        beneficiaries: state.beneficiaries.filter((b) => b.id !== id),
      };
    } else if (resource === "payment") {
      const target = state.payments.find((p) => p.id === id);
      if (target?.treasuryAccountId) {
        await prisma.treasuryAccount.updateMany({
          where: { id: target.treasuryAccountId, workspaceId: workspace.id },
          data: { currentBalance: { increment: target.amount } },
        });
      }
      nextState = {
        ...state,
        payments: state.payments.filter((p) => p.id !== id),
      };
    } else {
      return NextResponse.json({ error: "Unknown resource." }, { status: 400 });
    }

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        employeeSettings: writeHrPayrollState(
          workspace.employeeSettings,
          nextState
        ) as never,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete HR & Payroll record");
  }
}
