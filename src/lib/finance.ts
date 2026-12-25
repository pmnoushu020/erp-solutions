import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/calculations";
import { readPurchaseJournalLinks } from "@/lib/purchase-journal";

export async function recalcAccountBalance(accountId: string) {
  const acc = await prisma.treasuryAccount.findUnique({ where: { id: accountId } });
  if (!acc) return;

  const workspace = await prisma.workspace.findUnique({
    where: { id: acc.workspaceId },
    select: { accountingSettings: true },
  });
  const links = readPurchaseJournalLinks(workspace?.accountingSettings);
  const linkedPaymentIds = Object.entries(links.paymentTreasuries)
    .filter(([, tId]) => tId === accountId)
    .map(([pId]) => pId);

  const [incAgg, expAgg, spAgg] = await Promise.all([
    prisma.income.aggregate({
      where: { treasuryAccountId: accountId, status: "RECEIVED" },
      _sum: { total: true },
    }),
    prisma.expense.aggregate({
      where: { treasuryAccountId: accountId, status: "PAID" },
      _sum: { total: true },
    }),
    linkedPaymentIds.length > 0
      ? prisma.supplierPayment.aggregate({
          where: { id: { in: linkedPaymentIds }, status: "COMPLETED" },
          _sum: { amount: true },
        })
      : Promise.resolve({ _sum: { amount: 0 } }),
  ]);

  const balance = round2(
    Number(acc.openingBalance) +
      Number(incAgg._sum.total ?? 0) -
      Number(expAgg._sum.total ?? 0) -
      Number(spAgg._sum.amount ?? 0)
  );
  await prisma.treasuryAccount.update({
    where: { id: accountId },
    data: { currentBalance: balance },
  });
}
