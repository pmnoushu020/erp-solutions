import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("clients", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const forms = await prisma.clientRelatedForm.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ createdAt: "desc" }],
    });
    return NextResponse.json({ forms });
  } catch (error) {
    return handleApiError(error, "Failed to load related forms");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("clients", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Form name is required." },
        { status: 400 }
      );
    }

    const rawKey = cleanOptionalString(body.formKey) ?? name;
    const formKey = slugifyKey(rawKey) || `form_${Date.now()}`;

    const permissions =
      body.permissions && typeof body.permissions === "object"
        ? (body.permissions as Prisma.InputJsonValue)
        : Prisma.JsonNull;

    const form = await prisma.clientRelatedForm.create({
      data: {
        workspaceId: workspace.id,
        name,
        formKey,
        description: cleanOptionalString(body.description),
        isActive: body.isActive !== false,
        permissions,
      },
    });

    return NextResponse.json({ form }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create related form");
  }
}
