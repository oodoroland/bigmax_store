import { z } from "zod";
import { passwordSchema } from "./passwords.js";

const STAFF_ROLES = ["OWNER", "SALES", "INVENTORY", "FINANCE", "FULFILLMENT", "CATALOG"] as const;

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const nameSchema = z.string().trim().min(1, "Name is required.").max(120);
const rolesSchema = z
  .array(z.enum(STAFF_ROLES))
  .min(1, "Select at least one role.")
  .max(STAFF_ROLES.length)
  .refine((roles) => new Set(roles).size === roles.length, "Roles must not repeat.");

/** Login does not apply the full password policy (older passwords stay usable); max bounds hashing cost. */
export const loginSchema = z.strictObject({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const createStaffSchema = z.strictObject({
  email: emailSchema,
  name: nameSchema,
  roles: rolesSchema,
});

export const updateStaffSchema = z
  .strictObject({
    name: nameSchema.optional(),
    roles: rolesSchema.optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    expectedVersion: z.number().int().min(1),
  })
  .refine((patch) => patch.name !== undefined || patch.roles !== undefined || patch.status !== undefined, {
    message: "Provide at least one field to change.",
  });
