import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export function handleApiError(error: unknown, fallbackMessage: string) {
  console.error(fallbackMessage, error);

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return NextResponse.json(
      {
        error: "Database connection failed. Check DATABASE_URL and ensure PostgreSQL is running.",
        code: "DB_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "A record with this unique value already exists.", code: error.code },
        { status: 409 }
      );
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        {
          error: "Cannot complete action because related records exist.",
          code: error.code,
        },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        { error: "Record not found.", code: error.code },
        { status: 404 }
      );
    }
    if (error.code === "P2021" || error.code === "P2022") {
      return NextResponse.json(
        {
          error: "Database schema is not pushed yet. Run npx prisma db push.",
          code: "DB_SCHEMA_MISSING",
        },
        { status: 503 }
      );
    }
  }

  return NextResponse.json(
    { error: fallbackMessage },
    { status: 500 }
  );
}

export function cleanOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
