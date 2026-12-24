import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireAuthorizedUser } from "@/lib/auth";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "products");
const SAFE_FILENAME_RE = /^[a-f0-9-]+\.(jpg|png|webp|gif)$/i;

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { filename } = await context.params;
    const base = path.basename(filename);

    if (!SAFE_FILENAME_RE.test(base)) {
      return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
    }

    const ext = base.split(".").pop()?.toLowerCase() ?? "";
    const contentType = MIME_BY_EXT[ext];
    if (!contentType) {
      return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
    }

    const filePath = path.join(UPLOAD_DIR, base);
    const data = await readFile(filePath);

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  }
}
