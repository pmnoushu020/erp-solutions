import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";

export async function GET() {
  try {
    const workspace = await getOrCreateDefaultWorkspace();
    const notes = await prisma.itemNote.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({
      enableItemNotes: workspace.enableItemNotes,
      notes,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load item notes");
  }
}

export async function POST(request: NextRequest) {
  try {
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const title = cleanOptionalString(body.title);
    const content = cleanOptionalString(body.content);

    if (!title || !content) {
      return NextResponse.json(
        { error: "Title and note content are required." },
        { status: 400 }
      );
    }

    const note = await prisma.itemNote.create({
      data: {
        workspaceId: workspace.id,
        title,
        content,
        contentAr: cleanOptionalString(body.contentAr),
        isActive: body.isActive !== false,
      },
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create item note");
  }
}
