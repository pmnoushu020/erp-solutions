import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/calculations";

export async function recalcAccountBalance(accountId: string) {
  const acc = await prisma.treasuryAccount.findUnique({ where: { id: accountId } });
  if (!acc) return;
  const [incAgg, expAgg] = await Promise.all([
    prisma.income.aggregate({
      where: { treasuryAccountId: accountId, status: "RECEIVED" },
      _sum: { total: true },
    }),
    prisma.expense.aggregate({
      where: { treasuryAccountId: accountId, status: "PAID" },
      _sum: { total: true },
    }),
  ]);
  const balance = round2(
    Number(acc.openingBalance) + Number(incAgg._sum.total ?? 0) - Number(expAgg._sum.total ?? 0)
  );
  await prisma.treasuryAccount.update({
    where: { id: accountId },
    data: { currentBalance: balance },
  });
}
