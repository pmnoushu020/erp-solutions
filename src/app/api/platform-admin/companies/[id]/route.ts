import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { hashPassword } from "@/lib/auth";
import {
  applyCountryPresetToWorkspace,
  requirePlatformOwner,
} from "@/lib/platform-admin";
import { readWorkspaceCountryProfile } from "@/lib/country-presets";
import { ensureDefaultRoles, logActivity } from "@/lib/employees";
import {
  readSubscriptionConfig,
  readUpgradeRequests,
} from "@/lib/system-settings";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function readObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requirePlatformOwner();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const target = await prisma.workspace.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json(
        { error: "Company workspace not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const rawRoot = readObj(target.systemSettings);
    const currentSub = readSubscriptionConfig(rawRoot.subscription);
    const currentRequests = readUpgradeRequests(target.systemSettings);

    // Optional: reset a specific user's password or active status
    if (typeof body.resetUserId === "string" && body.resetUserId.trim()) {
      const targetUser = await prisma.user.findFirst({
        where: { id: body.resetUserId, workspaceId: target.id },
      });
      if (!targetUser) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      const updateData: { passwordHash?: string; isActive?: boolean } = {};
      if (typeof body.newPassword === "string" && body.newPassword.length >= 6) {
        updateData.passwordHash = hashPassword(body.newPassword);
      }
      if (typeof body.userIsActive === "boolean") {
        updateData.isActive = body.userIsActive;
      }
      if (Object.keys(updateData).length > 0) {
        await prisma.user.update({
          where: { id: targetUser.id },
          data: updateData,
        });
      }
    }

    // Optional: add a new user directly to this company workspace
    if (body.addUser && typeof body.addUser === "object") {
      const au = body.addUser as Record<string, unknown>;
      const username = (
        typeof au.username === "string" ? au.username.trim().toLowerCase() : ""
      );
      const password = typeof au.password === "string" ? au.password : "";
      const fullName =
        typeof au.fullName === "string" && au.fullName.trim()
          ? au.fullName.trim()
          : username;
      const email =
        typeof au.email === "string" && au.email.trim() ? au.email.trim() : null;

      if (!username || username.length < 3) {
        return NextResponse.json(
          { error: "Username must be at least 3 characters." },
          { status: 400 }
        );
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }
      const exists = await prisma.user.findUnique({
        where: {
          workspaceId_username: { workspaceId: target.id, username },
        },
        select: { id: true },
      });
      if (exists) {
        return NextResponse.json(
          { error: `Username "${username}" already exists in this company.` },
          { status: 409 }
        );
      }
      const roles = await ensureDefaultRoles(target.id);
      const adminRole =
        roles.find((r) => r.name === "Administrator") ?? roles[0] ?? null;

      await prisma.user.create({
        data: {
          workspaceId: target.id,
          fullName,
          username,
          email,
          passwordHash: hashPassword(password),
          isSuperAdmin: au.isCompanyAdmin !== false,
          isActive: true,
          roleId: adminRole?.id ?? null,
          language: "en",
        },
      });
    }

    const nextSub = body.subscription
      ? readSubscriptionConfig({ ...currentSub, ...body.subscription })
      : currentSub;

    let nextRequests = currentRequests;
    if (
      typeof body.resolveRequestId === "string" &&
      (body.resolveStatus === "APPROVED" || body.resolveStatus === "DISMISSED")
    ) {
      nextRequests = currentRequests.map((r) =>
        r.id === body.resolveRequestId ? { ...r, status: body.resolveStatus } : r
      );
    }

    const enabledModules = Array.isArray(body.enabledModules)
      ? body.enabledModules.filter((m: unknown): m is string => typeof m === "string")
      : target.enabledModules;

    const updated = await prisma.workspace.update({
      where: { id: target.id },
      data: {
        ...(body.name !== undefined
          ? { name: cleanOptionalString(body.name) ?? target.name }
          : {}),
        ...(body.nameAr !== undefined
          ? { nameAr: cleanOptionalString(body.nameAr) }
          : {}),
        ...(body.vatNumber !== undefined
          ? { vatNumber: cleanOptionalString(body.vatNumber) }
          : {}),
        ...(body.crNumber !== undefined
          ? { crNumber: cleanOptionalString(body.crNumber) }
          : {}),
        ...(body.defaultCurrency !== undefined
          ? {
              defaultCurrency:
                cleanOptionalString(body.defaultCurrency) ?? target.defaultCurrency,
            }
          : {}),
        enabledModules,
        systemSettings: {
          ...rawRoot,
          subscription: nextSub,
          upgradeRequests: nextRequests,
        } as never,
      },
    });

    const applyCountryCode = cleanOptionalString(body.applyCountryCode);
    let finalWorkspace = updated;
    if (applyCountryCode) {
      const applied = await applyCountryPresetToWorkspace(
        target.id,
        applyCountryCode,
        {
          replaceTaxCodes: body.replaceTaxCodes !== false,
          replacePaymentMethods: body.replacePaymentMethods !== false,
        }
      );
      if (applied) {
        finalWorkspace = applied;
      }
    }

    const finalSub = readSubscriptionConfig(
      readObj(finalWorkspace.systemSettings).subscription
    );
    const countryProfile = readWorkspaceCountryProfile(
      finalWorkspace.systemSettings
    );

    await logActivity({
      workspaceId: target.id,
      module: "PLATFORM",
      action: "UPDATE",
      entityType: "CompanyLicense",
      entityId: target.id,
      entityLabel: `${finalWorkspace.name} (${finalSub.status} · ${finalSub.planName})`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({
      ok: true,
      company: finalWorkspace,
      subscription: finalSub,
      countryProfile,
      upgradeRequests: nextRequests,
    });
  } catch (error) {
    return handleApiError(error, "Failed to update company license");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requirePlatformOwner();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const target = await prisma.workspace.findUnique({
      where: { id },
      select: { id: true, slug: true, name: true },
    });
    if (!target) {
      return NextResponse.json(
        { error: "Company workspace not found." },
        { status: 404 }
      );
    }
    if (target.slug === "default") {
      return NextResponse.json(
        { error: "Cannot delete the primary platform workspace." },
        { status: 400 }
      );
    }

    await prisma.workspace.delete({ where: { id: target.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete company workspace");
  }
}
