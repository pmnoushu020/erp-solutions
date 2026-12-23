export interface MinimalChartAccount {
  code: string;
  parentCode: string | null;
  accountType: string;
}

const CATEGORY_BASE_CODE: Record<string, number> = {
  ASSET: 1000,
  LIABILITY: 2000,
  EQUITY: 3000,
  BRANCH: 6000,
  INCOME: 4000,
  REVENUE: 4000,
  EXPENSE: 5000,
};

/**
 * Generates the next guaranteed-unique numeric account/ledger code
 * under the specified parent code (or category root), avoiding all
 * existing codes in the workspace.
 */
export function suggestNextChartAccountCode(
  parentCode: string | null | undefined,
  accountType: string,
  accounts: MinimalChartAccount[]
): string {
  const existingCodes = new Set(accounts.map((a) => a.code.trim().toLowerCase()));
  const pickFirstUnused = (start: number): string => {
    let candidate = Math.max(1, start);
    while (existingCodes.has(String(candidate).toLowerCase())) {
      candidate += 1;
    }
    return String(candidate);
  };

  const trimmedParent = parentCode?.trim() || "";
  if (trimmedParent) {
    const parentNum = Number.parseInt(trimmedParent, 10);
    const siblings = accounts.filter((a) => a.parentCode === trimmedParent);
    const numericSiblings = siblings
      .map((s) => Number.parseInt(s.code, 10))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (Number.isFinite(parentNum) && parentNum > 0) {
      // Prefer immediate child slots when parent ends with "0" (e.g. 1510 -> 1511..1519)
      if (trimmedParent.endsWith("0")) {
        for (let offset = 1; offset <= 9; offset += 1) {
          const candidate = String(parentNum + offset);
          if (!existingCodes.has(candidate.toLowerCase())) {
            // Only use +1..+9 when siblings aren't already in a higher tens-range (like 1100 -> 1200..1400)
            const hasLargerSameLenSibling = numericSiblings.some(
              (n) =>
                String(n).length === trimmedParent.length &&
                n > parentNum + 9 &&
                n < parentNum + 1000
            );
            if (!hasLargerSameLenSibling) {
              return candidate;
            }
            break;
          }
        }
      }

      // Check siblings in the same digit length as parent (e.g. 1500 -> 1510..1540 -> 1541)
      const sameLengthSiblings = numericSiblings.filter(
        (n) => String(n).length === trimmedParent.length
      );
      if (sameLengthSiblings.length > 0) {
        return pickFirstUnused(Math.max(...sameLengthSiblings) + 1);
      }

      // Otherwise use parentPrefix + 01 (e.g. 1102 -> 110201, 1510 -> 151001)
      return pickFirstUnused(parentNum * 100 + 1);
    }

    if (numericSiblings.length > 0) {
      return pickFirstUnused(Math.max(...numericSiblings) + 1);
    }
  }

  const base = CATEGORY_BASE_CODE[accountType] ?? 1000;
  return pickFirstUnused(base + 1);
}
