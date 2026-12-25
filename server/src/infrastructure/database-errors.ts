/**
 * Extracts the PostgreSQL error class and constraint name from Prisma driver-adapter errors.
 * Modules map *named* constraints to domain errors (standard §3); anything else stays a 500.
 */
export interface PostgresErrorInfo {
  prismaCode: string;
  sqlState: string | null;
  constraint: string | null;
}

interface AdapterCause {
  originalCode?: unknown;
  originalMessage?: unknown;
  constraint?: { index?: unknown };
}

function adapterCause(error: object): AdapterCause | null {
  const meta = (error as { meta?: { driverAdapterError?: { cause?: AdapterCause } } }).meta;
  return meta?.driverAdapterError?.cause ?? null;
}

export function isPrismaError(error: unknown): error is { code: string; clientVersion: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "clientVersion" in error &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

export function postgresErrorInfo(error: unknown): PostgresErrorInfo | null {
  if (!isPrismaError(error)) return null;
  const cause = adapterCause(error);
  const sqlState = typeof cause?.originalCode === "string" ? cause.originalCode : null;
  let constraint = typeof cause?.constraint?.index === "string" ? cause.constraint.index : null;
  if (!constraint && typeof cause?.originalMessage === "string") {
    constraint = /constraint "([^"]+)"/.exec(cause.originalMessage)?.[1] ?? null;
  }
  return { prismaCode: error.code, sqlState, constraint };
}

export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const info = postgresErrorInfo(error);
  return info?.sqlState === "23505" && info.constraint === constraint;
}

/** A row is still referenced (ON DELETE RESTRICT), e.g. deleting a category that has children. */
export function isForeignKeyViolation(error: unknown, constraint: string): boolean {
  const info = postgresErrorInfo(error);
  return info?.sqlState === "23503" && info.constraint === constraint;
}
