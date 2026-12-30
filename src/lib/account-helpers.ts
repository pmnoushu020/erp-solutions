import type { ChartAccountRecord } from "@/components/accounting/AccountFormModal";

export interface TreasuryAccountLite {
  id: string;
  accountCode: string;
  type: string;
  name: string;
  nameAr: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  currency?: string;
  isDefault?: boolean;
  isActive?: boolean;
  chartAccountId?: string | null;
}

export interface DepositAccountChoice {
  key: string; // "treasury:<id>" or "coa:<id>"
  label: string;
  keywords: string;
  chartAccountId: string;
  treasuryId: string | null;
}

/**
 * Classifies an active posting ChartAccount as "CASH", "BANK", or null.
 */
export function classifyCashOrBank(
  acc: Pick<ChartAccountRecord, "code" | "name" | "accountType" | "parentCode">,
  accountByCode: Map<string, Pick<ChartAccountRecord, "parentCode">>
): "CASH" | "BANK" | null {
  if (acc.code.startsWith("1101")) return "CASH";
  if (acc.code.startsWith("1102")) return "BANK";
  let cursor: string | null | undefined = acc.parentCode;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    if (cursor === "1101") return "CASH";
    if (cursor === "1102") return "BANK";
    cursor = accountByCode.get(cursor)?.parentCode;
  }
  if (acc.accountType === "ASSET") {
    if (/\bbank\b/i.test(acc.name)) return "BANK";
    if (/\b(cash|petty cash|safe|treasury)\b/i.test(acc.name)) return "CASH";
  }
  return null;
}

/**
 * Identifies company Cash & Bank accounts (used for Bank/Cash payment side & Contra),
 * so they are excluded from the Receipt / Payment counterparty Account dropdown.
 */
export function isCashOrBankAccount(
  acc: Pick<ChartAccountRecord, "id" | "code" | "name" | "accountType" | "parentCode">,
  treasuryLinkedChartIds: Set<string>,
  accountByCode: Map<string, Pick<ChartAccountRecord, "parentCode">>
): boolean {
  if (treasuryLinkedChartIds.has(acc.id)) return true;
  if (acc.code.startsWith("1101") || acc.code.startsWith("1102")) {
    return true;
  }
  let cursor: string | null | undefined = acc.parentCode;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    if (cursor === "1101" || cursor === "1102") return true;
    cursor = accountByCode.get(cursor)?.parentCode;
  }
  return (
    acc.accountType === "ASSET" &&
    /\b(cash|petty cash|bank|treasury|safe)\b/i.test(acc.name)
  );
}

/**
 * Builds deduplicated Bank and Cash dropdown choices from TreasuryAccounts
 * plus any unlinked 1102* (Bank) / 1101* (Cash) Chart of Accounts ledgers.
 */
export function buildBankAndCashChoices(
  treasuries: TreasuryAccountLite[],
  activePostingLedgers: ChartAccountRecord[],
  isAr: boolean
): {
  bankChoices: DepositAccountChoice[];
  cashChoices: DepositAccountChoice[];
} {
  const defaultBankLedger =
    activePostingLedgers.find(
      (a) =>
        a.code === "1102" ||
        a.code.startsWith("1102") ||
        a.parentCode === "1102" ||
        /bank/i.test(a.name)
    ) ?? activePostingLedgers.find((a) => a.accountType === "ASSET");

  const defaultCashLedger =
    activePostingLedgers.find(
      (a) =>
        a.code === "1101" ||
        a.code.startsWith("1101") ||
        a.parentCode === "1101" ||
        /cash/i.test(a.name)
    ) ?? activePostingLedgers.find((a) => a.accountType === "ASSET");

  const bankChoices: DepositAccountChoice[] = [];
  const bankLinkedCoaIds = new Set<string>();

  for (const tr of treasuries.filter(
    (x) => x.isActive !== false && x.type === "BANK_ACCOUNT"
  )) {
    const resolvedCoaId = tr.chartAccountId || defaultBankLedger?.id || "";
    if (tr.chartAccountId) bankLinkedCoaIds.add(tr.chartAccountId);
    const displayName = isAr && tr.nameAr ? tr.nameAr : tr.name;
    const bankMeta = [tr.bankName, tr.accountNumber].filter(Boolean).join(" · ");
    bankChoices.push({
      key: `treasury:${tr.id}`,
      label: bankMeta
        ? `${displayName} — ${bankMeta} (${tr.accountCode})`
        : `${displayName} (${tr.accountCode})`,
      keywords: `${tr.name} ${tr.nameAr ?? ""} ${tr.bankName ?? ""} ${tr.accountNumber ?? ""} ${tr.accountCode}`,
      chartAccountId: resolvedCoaId,
      treasuryId: tr.id,
    });
  }

  for (const acc of activePostingLedgers) {
    if (bankLinkedCoaIds.has(acc.id)) continue;
    if (
      acc.accountType === "ASSET" &&
      (acc.code.startsWith("1102") ||
        acc.parentCode === "1102" ||
        /bank/i.test(acc.name))
    ) {
      bankChoices.push({
        key: `coa:${acc.id}`,
        label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
        keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
        chartAccountId: acc.id,
        treasuryId: null,
      });
    }
  }

  const cashChoices: DepositAccountChoice[] = [];
  const cashLinkedCoaIds = new Set<string>();

  for (const tr of treasuries.filter(
    (x) => x.isActive !== false && x.type !== "BANK_ACCOUNT"
  )) {
    const resolvedCoaId = tr.chartAccountId || defaultCashLedger?.id || "";
    if (tr.chartAccountId) cashLinkedCoaIds.add(tr.chartAccountId);
    const displayName = isAr && tr.nameAr ? tr.nameAr : tr.name;
    cashChoices.push({
      key: `treasury:${tr.id}`,
      label: `${displayName} (${tr.accountCode})`,
      keywords: `${tr.name} ${tr.nameAr ?? ""} ${tr.accountCode}`,
      chartAccountId: resolvedCoaId,
      treasuryId: tr.id,
    });
  }

  for (const acc of activePostingLedgers) {
    if (cashLinkedCoaIds.has(acc.id)) continue;
    if (
      acc.accountType === "ASSET" &&
      (acc.code.startsWith("1101") ||
        acc.parentCode === "1101" ||
        /cash|safe|treasury/i.test(acc.name))
    ) {
      cashChoices.push({
        key: `coa:${acc.id}`,
        label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
        keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
        chartAccountId: acc.id,
        treasuryId: null,
      });
    }
  }

  return { bankChoices, cashChoices };
}
