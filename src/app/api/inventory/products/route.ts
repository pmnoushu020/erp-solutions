import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  createWithAutoCodeRetry,
  pickNextSequentialCode,
} from "@/lib/code-generator";

async function generateNextProductCode(workspaceId: string): Promise<string> {
  const existing = await prisma.product.findMany({
    where: { workspaceId, code: { startsWith: "PRD-" } },
    select: { code: true },
  });
  return pickNextSequentialCode(
    existing.map((p) => p.code),
    "PRD-",
    4
  );
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [products, itemGroups] = await Promise.all([
      prisma.product.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          itemGroup: { select: { id: true, name: true, nameAr: true } },
        },
      }),
      prisma.itemGroup.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ name: "asc" }],
        include: { _count: { select: { products: true } } },
      }),
    ]);

    return NextResponse.json({ products, itemGroups });
  } catch (error) {
    return handleApiError(error, "Failed to load products & services");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    // Support bulk CSV import array
    if (Array.isArray(body.bulkItems)) {
      let createdCount = 0;
      const errors: string[] = [];
      for (const raw of body.bulkItems) {
        const rec = (raw ?? {}) as Record<string, unknown>;
        const name = typeof rec.name === "string" ? rec.name.trim() : "";
        if (!name) continue;
        const code =
          cleanOptionalString(rec.code) ??
          (await generateNextProductCode(workspace.id));
        try {
          await prisma.product.create({
            data: {
              workspaceId: workspace.id,
              code,
              barcode: cleanOptionalString(rec.barcode),
              type: rec.type === "SERVICE" ? "SERVICE" : "PRODUCT",
              name,
              nameAr: cleanOptionalString(rec.nameAr),
              description: cleanOptionalString(rec.description),
              category: cleanOptionalString(rec.category),
              brand: cleanOptionalString(rec.brand),
              unit: cleanOptionalString(rec.unit) ?? "Pcs",
              costPrice: round2(Math.max(0, toNumber(rec.costPrice, 0))),
              sellingPrice: round2(Math.max(0, toNumber(rec.sellingPrice, 0))),
              taxRate: round2(
                Math.max(
                  0,
                  Math.min(
                    100,
                    toNumber(rec.taxRate, Number(workspace.defaultTaxRate))
                  )
                )
              ),
              stockQty: round2(Math.max(0, toNumber(rec.stockQty, 0))),
              isActive: rec.isActive !== false,
            },
          });
          createdCount += 1;
        } catch {
          errors.push(code);
        }
      }
      return NextResponse.json({ createdCount, errors }, { status: 201 });
    }

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Product/service name is required." },
        { status: 400 }
      );
    }

    const manualCode = cleanOptionalString(body.code);

    const product = await createWithAutoCodeRetry(
      manualCode,
      () => generateNextProductCode(workspace.id),
      (code) =>
        prisma.product.create({
          data: {
            workspaceId: workspace.id,
            code,
            barcode: cleanOptionalString(body.barcode),
            type: body.type === "SERVICE" ? "SERVICE" : "PRODUCT",
            name,
            nameAr: cleanOptionalString(body.nameAr),
            description: cleanOptionalString(body.description),
            category: cleanOptionalString(body.category),
            brand: cleanOptionalString(body.brand),
            itemGroupId: cleanOptionalString(body.itemGroupId),
            unit: cleanOptionalString(body.unit) ?? "Pcs",
            costPrice: round2(Math.max(0, toNumber(body.costPrice, 0))),
            sellingPrice: round2(Math.max(0, toNumber(body.sellingPrice, 0))),
            taxRate: round2(
              Math.max(
                0,
                Math.min(
                  100,
                  toNumber(body.taxRate, Number(workspace.defaultTaxRate))
                )
              )
            ),
            stockQty: round2(Math.max(0, toNumber(body.stockQty, 0))),
            lowStockAlert: round2(Math.max(0, toNumber(body.lowStockAlert, 5))),
            imageUrl: cleanOptionalString(body.imageUrl),
            isActive: body.isActive !== false,
          },
          include: {
            itemGroup: { select: { id: true, name: true, nameAr: true } },
          },
        })
    );

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create product/service");
  }
}
