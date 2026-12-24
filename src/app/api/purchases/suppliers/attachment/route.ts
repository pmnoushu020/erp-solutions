import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "suppliers");
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "txt",
]);

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["purchases", "create"],
      ["sales", "create"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a file to upload." },
        { status: 400 }
      );
    }

    const originalExt = path.extname(file.name).replace(".", "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(originalExt)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Allowed: PDF, JPG, PNG, WebP, GIF, DOC, DOCX, XLS, XLSX, CSV, TXT.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = `${crypto.randomUUID()}.${originalExt}`;

    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(path.join(UPLOAD_DIR, filename), buffer);

    return NextResponse.json(
      {
        attachment: {
          name: file.name,
          url: `/api/purchases/suppliers/attachment/${filename}`,
          size: file.size,
          type: file.type || originalExt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to upload supplier attachment:", error);
    return NextResponse.json(
      { error: "Failed to upload attachment." },
      { status: 500 }
    );
  }
}
