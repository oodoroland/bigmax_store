import type { Request, Response } from "express";
import { parseCookie, stringifySetCookie } from "cookie";
import type { Env } from "../config/env.js";

/**
 * Staff session cookie. Same-origin deployment (Next.js rewrites /api to this server), so:
 * HttpOnly (no JS access), SameSite=Strict (never sent cross-site), Path=/, and the __Host-
 * prefix when Secure, which forbids a Domain attribute (no subdomain can overwrite it).
 * No Max-Age: the cookie ends with the browser session; the server enforces idle/absolute expiry.
 */
export function sessionCookieName(env: Env): string {
  return env.COOKIE_SECURE ? "__Host-bmx_session" : "bmx_session";
}

export function readSessionToken(req: Request, env: Env): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  return parseCookie(header)[sessionCookieName(env)];
}

function append(res: Response, value: string): void {
  res.append("Set-Cookie", value);
}

export function setSessionCookie(res: Response, env: Env, token: string): void {
  append(
    res,
    stringifySetCookie({
      name: sessionCookieName(env),
      value: token,
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "strict",
      path: "/",
    }),
  );
}

export function clearSessionCookie(res: Response, env: Env): void {
  append(
    res,
    stringifySetCookie({
      name: sessionCookieName(env),
      value: "",
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "strict",
      path: "/",
      expires: new Date(0),
    }),
  );
}
