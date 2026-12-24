import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "suppliers");
const SAFE_FILENAME_RE =
  /^[a-f0-9-]+\.(pdf|jpg|jpeg|png|webp|gif|doc|docx|xls|xlsx|csv|txt)$/i;

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["purchases", "view"],
      ["sales", "view"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const { filename } = await context.params;
    const base = path.basename(filename);

    if (!SAFE_FILENAME_RE.test(base)) {
      return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
    }

    const ext = base.split(".").pop()?.toLowerCase() ?? "";
    const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";

    const data = await readFile(path.join(UPLOAD_DIR, base));

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${base}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}
