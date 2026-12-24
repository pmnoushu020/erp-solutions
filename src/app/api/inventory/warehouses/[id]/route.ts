import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_PERMISSIONS = new Set([
  "EVERYONE",
  "ONLY_ME",
  "SPECIFIC_USERS",
  "ROLES",
]);

function normalizePermission(value: unknown, fallback: string): string {
  return typeof value === "string" && VALID_PERMISSIONS.has(value)
    ? value
    : fallback;
}

function normalizeUsers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.warehouse.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Warehouse not found." },
        { status: 404 }
      );
    }

    const makePrimary =
      typeof body.isPrimary === "boolean" ? body.isPrimary : existing.isPrimary;

    const nextViewPerm =
      body.viewPermission !== undefined
        ? normalizePermission(body.viewPermission, existing.viewPermission)
        : existing.viewPermission;
    const nextCreateInvPerm =
      body.createInvoicesPermission !== undefined
        ? normalizePermission(
            body.createInvoicesPermission,
            existing.createInvoicesPermission
          )
        : existing.createInvoicesPermission;
    const nextUpdateStockPerm =
      body.updateStockPermission !== undefined
        ? normalizePermission(
            body.updateStockPermission,
            existing.updateStockPermission
          )
        : existing.updateStockPermission;

    const warehouse = await prisma.$transaction(async (tx) => {
      if (makePrimary && !existing.isPrimary) {
        await tx.warehouse.updateMany({
          where: { workspaceId: existing.workspaceId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.warehouse.update({
        where: { id },
        data: {
          code: cleanOptionalString(body.code) ?? existing.code,
          name: cleanOptionalString(body.name) ?? existing.name,
          nameAr:
            body.nameAr !== undefined
              ? cleanOptionalString(body.nameAr)
              : existing.nameAr,
          location:
            body.location !== undefined
              ? cleanOptionalString(body.location)
              : existing.location,
          shippingAddress:
            body.shippingAddress !== undefined
              ? cleanOptionalString(body.shippingAddress)
              : existing.shippingAddress,
          manager:
            body.manager !== undefined
              ? cleanOptionalString(body.manager)
              : existing.manager,
          phone:
            body.phone !== undefined
              ? cleanOptionalString(body.phone)
              : existing.phone,
          description:
            body.description !== undefined
              ? cleanOptionalString(body.description)
              : existing.description,
          viewPermission: nextViewPerm,
          viewUsers:
            nextViewPerm === "SPECIFIC_USERS"
              ? body.viewUsers !== undefined
                ? normalizeUsers(body.viewUsers)
                : existing.viewUsers
              : [],
          createInvoicesPermission: nextCreateInvPerm,
          createInvoicesUsers:
            nextCreateInvPerm === "SPECIFIC_USERS"
              ? body.createInvoicesUsers !== undefined
                ? normalizeUsers(body.createInvoicesUsers)
                : existing.createInvoicesUsers
              : [],
          updateStockPermission: nextUpdateStockPerm,
          updateStockUsers:
            nextUpdateStockPerm === "SPECIFIC_USERS"
              ? body.updateStockUsers !== undefined
                ? normalizeUsers(body.updateStockUsers)
                : existing.updateStockUsers
              : [],
          isPrimary: makePrimary,
          isActive:
            typeof body.isActive === "boolean"
              ? body.isActive
              : existing.isActive,
        },
      });
    });

    return NextResponse.json({ warehouse });
  } catch (error) {
    return handleApiError(error, "Failed to update warehouse");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.warehouse.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Warehouse not found." },
        { status: 404 }
      );
    }
    if (existing.isPrimary) {
      return NextResponse.json(
        { error: "Cannot delete the primary warehouse." },
        { status: 400 }
      );
    }

    await prisma.warehouse.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete warehouse");
  }
}
