import type { Role } from "../lib/roles.js";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        username: string;
        role: Role;
      };
    }
  }
}

export {};
