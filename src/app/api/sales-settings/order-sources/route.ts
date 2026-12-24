import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const sources = await prisma.orderSource.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({
      sources,
      defaultOrderSourceId: workspace.defaultOrderSourceId ?? "",
      mandatory: workspace.orderSourceMandatory,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load order sources");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const rawSources: unknown[] = Array.isArray(body.sources)
      ? body.sources
      : [];
    const defaultClientKey =
      typeof body.defaultKey === "string" ? body.defaultKey : "";
    const mandatory = Boolean(body.mandatory);

    const cleaned = rawSources
      .map((raw, idx) => {
        const rec = (raw ?? {}) as Record<string, unknown>;
        const name = typeof rec.name === "string" ? rec.name.trim() : "";
        const clientKey =
          typeof rec.clientKey === "string"
            ? rec.clientKey
            : typeof rec.id === "string"
              ? rec.id
              : `row_${idx}`;
        return {
          clientKey,
          name,
          isActive: rec.isActive !== false,
          sortOrder: idx,
        };
      })
      .filter((s) => s.name.length > 0);

    const result = await prisma.$transaction(async (tx) => {
      await tx.orderSource.deleteMany({
        where: { workspaceId: workspace.id },
      });

      const created: Array<{
        id: string;
        workspaceId: string;
        name: string;
        isActive: boolean;
        sortOrder: number;
      }> = [];
      let resolvedDefaultId: string | null = null;

      for (const item of cleaned) {
        const row = await tx.orderSource.create({
          data: {
            workspaceId: workspace.id,
            name: item.name,
            isActive: item.isActive,
            sortOrder: item.sortOrder,
          },
        });
        created.push(row);
        if (defaultClientKey && item.clientKey === defaultClientKey && item.isActive) {
          resolvedDefaultId = row.id;
        }
      }

      await tx.workspace.update({
        where: { id: workspace.id },
        data: {
          defaultOrderSourceId: resolvedDefaultId,
          orderSourceMandatory: mandatory,
        },
      });

      return { created, defaultOrderSourceId: resolvedDefaultId };
    });

    return NextResponse.json({
      sources: result.created,
      defaultOrderSourceId: result.defaultOrderSourceId ?? "",
      mandatory,
    });
  } catch (error) {
    return handleApiError(error, "Failed to save order sources");
  }
}
