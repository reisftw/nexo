import crypto from "node:crypto";
export function hasPermission(u, p) { return Boolean(u?.is_super_admin || u?.permissions?.includes(p)); }
export function hasRegionalAccess(u, id) { return !id || u?.is_super_admin || (Array.isArray(u?.regional_ids) && u.regional_ids.includes(String(id))); }
export function createToken() { return crypto.randomBytes(32).toString("base64url"); }
export function hashToken(t) { return crypto.createHash("sha256").update(t).digest("hex"); }
export function redactError(e) { return String(e?.message || e).replace(/(password|secret|token|authorization)=?[^\s,;]*/gi, "$1=[REDACTED]"); }
export function safePagination(i = {}) { const page = Math.max(1, Math.min(10000, Number.parseInt(i.page, 10) || 1)); const limit = Math.max(1, Math.min(100, Number.parseInt(i.limit, 10) || 25)); return { page, limit, offset: (page - 1) * limit }; }
