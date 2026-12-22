import type { AuthContext } from "../modules/identity/auth-context.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware for staff routes. */
      auth?: AuthContext;
    }
  }
}

export {};
