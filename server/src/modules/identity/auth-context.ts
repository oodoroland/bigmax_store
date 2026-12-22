import type { Request } from "express";
import type { StaffRole } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import type { Permission } from "./permissions.js";

/** Authenticated staff identity attached to the request by the authenticate middleware. */
export interface AuthContext {
  sessionId: string;
  userId: string;
  businessId: string;
  email: string;
  name: string;
  roles: StaffRole[];
  permissions: Permission[];
  mustChangePassword: boolean;
  absoluteExpiresAt: Date;
}

/** For handlers mounted behind authenticate: returns the context or fails closed. */
export function requireAuth(req: Request): AuthContext {
  if (!req.auth) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return req.auth;
}

export interface StaffSessionView {
  user: {
    id: string;
    email: string;
    name: string;
    roles: StaffRole[];
    permissions: Permission[];
    mustChangePassword: boolean;
  };
  csrfToken: string;
  session: { absoluteExpiresAt: string; idleTimeoutMinutes: number };
}
