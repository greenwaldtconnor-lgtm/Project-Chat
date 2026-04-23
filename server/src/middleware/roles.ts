import type { NextFunction, Request, Response } from "express";
import type { Role } from "../lib/roles.js";

export function requireRole(roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ error: "You do not have permission to do that." });
    }

    next();
  };
}
