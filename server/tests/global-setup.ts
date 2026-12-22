import { execFileSync } from "node:child_process";

/** Applies all migrations to the test database before any test file runs. */
export default function setup(): void {
  const url = process.env.DATABASE_URL ?? "";
  if (!/\/bigmax_test(\?|$)/.test(url) && !process.env.CI) {
    throw new Error("Refusing to run tests: DATABASE_URL must point at the bigmax_test database.");
  }
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], { stdio: "inherit", env: process.env });
}
