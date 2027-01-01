import crypto from "node:crypto";
import type { AuthenticatedUser } from "../shared/types.js";

type UserLike = Partial<AuthenticatedUser> & { permissions?: readonly string[] | null; regional_ids?: readonly string[] | null };

export function hasPermission(user: UserLike | null | undefined, permission: string): boolean { return Boolean(user?.is_super_admin || user?.permissions?.includes(permission)); }
export function hasRegionalAccess(user: UserLike | null | undefined, regionalId?: string | number | null): boolean { return !regionalId || Boolean(user?.is_super_admin) || Boolean(user?.regional_ids?.includes(String(regionalId))); }
export function createToken(): string { return crypto.randomBytes(32).toString("base64url"); }
export function hashToken(token: string): string { return crypto.createHash("sha256").update(token).digest("hex"); }
export function redactError(error: unknown): string { const message = error instanceof Error ? error.message : String(error); return message.replace(/(password|secret|token|authorization)=?[^\s,;]*/gi, "$1=[REDACTED]"); }
export function safePagination(input: Record<string, unknown> = {}): { page: number; limit: number; offset: number } { const page = Math.max(1, Math.min(10000, Number.parseInt(String(input.page ?? ""), 10) || 1)); const limit = Math.max(1, Math.min(100, Number.parseInt(String(input.limit ?? ""), 10) || 25)); return { page, limit, offset: (page - 1) * limit }; }
