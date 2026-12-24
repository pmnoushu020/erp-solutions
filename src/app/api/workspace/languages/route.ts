import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();

    const code =
      typeof body.code === "string" ? body.code.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const nativeName =
      typeof body.nativeName === "string" && body.nativeName.trim()
        ? body.nativeName.trim()
        : name;
    const direction = body.direction === "rtl" ? "rtl" : "ltr";

    if (!code || code.length < 2 || code.length > 10 || !name) {
      return NextResponse.json(
        { error: "Valid language code and name are required." },
        { status: 400 }
      );
    }

    const isDefault = Boolean(body.isDefault);

    const language = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.languageConfig.updateMany({
          where: { workspaceId: workspace.id },
          data: { isDefault: false },
        });
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { defaultLanguage: code },
        });
      }

      return tx.languageConfig.upsert({
        where: {
          workspaceId_code: { workspaceId: workspace.id, code },
        },
        update: {
          name,
          nativeName,
          direction,
          isDefault,
          isActive: true,
        },
        create: {
          workspaceId: workspace.id,
          code,
          name,
          nativeName,
          direction,
          isDefault,
          isActive: true,
        },
      });
    });

    return NextResponse.json({ language }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to save language");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const code =
      typeof body.code === "string" ? body.code.trim().toLowerCase() : "";

    if (!code) {
      return NextResponse.json(
        { error: "Language code is required." },
        { status: 400 }
      );
    }

    const language = await prisma.$transaction(async (tx) => {
      if (body.isDefault === true) {
        await tx.languageConfig.updateMany({
          where: { workspaceId: workspace.id },
          data: { isDefault: false },
        });
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { defaultLanguage: code },
        });
      }

      return tx.languageConfig.update({
        where: {
          workspaceId_code: { workspaceId: workspace.id, code },
        },
        data: {
          ...(typeof body.isActive === "boolean"
            ? { isActive: body.isActive }
            : {}),
          ...(body.isDefault === true
            ? { isDefault: true, isActive: true }
            : {}),
        },
      });
    });

    return NextResponse.json({ language });
  } catch (error) {
    return handleApiError(error, "Failed to update language");
  }
}
