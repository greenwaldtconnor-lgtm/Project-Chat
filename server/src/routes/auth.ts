import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ROLE, THEME } from "../lib/roles.js";
import { requireAuth } from "../middleware/auth.js";
import { createToken, hashPassword, verifyPassword } from "../services/auth.js";
import { detectMobileRequest } from "../services/device.js";

const router = Router();

const credentialsSchema = z.object({
  username: z.string().trim().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8).max(72)
});

const roleSchema = z.enum([ROLE.CHATTER, ROLE.MODERATOR, ROLE.OWNER]);
const themeSchema = z.enum([THEME.DARK, THEME.LIGHT]);

router.post("/register", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid username or password format." });
  }

  const username = parsed.data.username.trim();
  const existingUser = await prisma.user.findUnique({ where: { username } });
  if (existingUser) {
    return res.status(409).json({ error: "Username is already taken." });
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const createdUser = await prisma.$transaction(async (tx) => {
    const userCount = await tx.user.count();
    return tx.user.create({
      data: {
        username,
        passwordHash,
        role: userCount === 0 ? ROLE.OWNER : ROLE.CHATTER
      }
    });
  });
  const createdRole = roleSchema.parse(createdUser.role);
  const createdTheme = themeSchema.parse(createdUser.themePreference);

  const token = createToken({
    userId: createdUser.id,
    username: createdUser.username,
    role: createdRole
  });

  return res.status(201).json({
    token,
    user: {
      id: createdUser.id,
      username: createdUser.username,
      role: createdRole,
      themePreference: createdTheme,
      isMobile: detectMobileRequest(req)
    }
  });
});

router.post("/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid username or password format." });
  }

  const user = await prisma.user.findUnique({ where: { username: parsed.data.username.trim() } });
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials." });
  }

  const isValid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: "Invalid credentials." });
  }
  const userRole = roleSchema.parse(user.role);
  const userTheme = themeSchema.parse(user.themePreference);

  const token = createToken({
    userId: user.id,
    username: user.username,
    role: userRole
  });

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: userRole,
      themePreference: userTheme,
      isMobile: detectMobileRequest(req)
    }
  });
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    select: {
      id: true,
      username: true,
      role: true,
      themePreference: true
    }
  });

  if (!user || !roleSchema.safeParse(user.role).success || !themeSchema.safeParse(user.themePreference).success) {
    return res.status(500).json({ error: "User data is invalid." });
  }

  return res.json({
    user: {
      ...user,
      isMobile: detectMobileRequest(req)
    }
  });
});

export default router;
