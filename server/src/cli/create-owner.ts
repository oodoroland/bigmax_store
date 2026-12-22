/**
 * Bootstraps the business and its first owner account. There is no public sign-up.
 *
 *   pnpm owner:create --business "BigMax" --timezone Africa/Monrovia --email owner@example.com --name "Owner Name"
 *
 * Prints a one-time temporary password; the owner must change it at first login.
 * Refuses to run once any owner exists (further staff are created from the admin app).
 */
import { parseArgs } from "node:util";
import { z } from "zod";
import { loadEnv } from "../config/env.js";
import { createDatabase } from "../infrastructure/database.js";
import { normalizeEmail } from "../modules/identity/auth-service.js";
import { generateTemporaryPassword, hashPassword } from "../modules/identity/passwords.js";

const argsSchema = z.strictObject({
  business: z.string().trim().min(1).max(200),
  timezone: z.string().refine((zone) => Intl.supportedValuesOf("timeZone").includes(zone), "unknown IANA time zone"),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(1).max(120),
});

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      business: { type: "string" },
      timezone: { type: "string" },
      email: { type: "string" },
      name: { type: "string" },
    },
    strict: true,
  });
  const parsed = argsSchema.safeParse(values);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `--${issue.path.join(".")}: ${issue.message}`).join("\n"));
  }
  const args = parsed.data;
  const db = createDatabase(loadEnv());
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const result = await db.$transaction(async (tx) => {
      // Serialize concurrent bootstrap runs.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('bigmax:create-owner'))`;
      if ((await tx.staffRoleAssignment.count({ where: { role: "OWNER" } })) > 0) {
        throw new Error("An owner already exists. Create additional staff from the admin app.");
      }
      const business =
        (await tx.business.findFirst({ orderBy: { createdAt: "asc" } })) ??
        (await tx.business.create({ data: { name: args.business, timezone: args.timezone } }));
      const user = await tx.user.create({
        data: {
          email: normalizeEmail(args.email),
          name: args.name,
          passwordHash,
          mustChangePassword: true,
          roles: { create: { role: "OWNER", businessId: business.id } },
        },
      });
      await tx.auditEvent.create({
        data: {
          businessId: business.id,
          actorType: "SYSTEM",
          action: "staff.bootstrap_owner",
          targetType: "user",
          targetId: user.id,
          outcome: "SUCCESS",
        },
      });
      return { business: business.name, email: user.email };
    });

    process.stdout.write(
      `Owner created for "${result.business}": ${result.email}\n` +
        `Temporary password (shown once, change at first login): ${temporaryPassword}\n`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`create-owner failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
