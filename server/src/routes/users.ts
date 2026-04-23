import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ROLE, THEME } from "../lib/roles.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { createModerationLog } from "../services/moderation.js";

const router = Router();

router.use(requireAuth);

router.get("/", async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { username: "asc" },
    select: {
      id: true,
      username: true,
      role: true,
      themePreference: true
    }
  });

  return res.json({ users });
});

router.patch("/:id/role", requireRole([ROLE.OWNER]), async (req, res) => {
  const paramsSchema = z.object({ id: z.string().min(1) });
  const bodySchema = z.object({ role: z.enum([ROLE.CHATTER, ROLE.MODERATOR]) });

  const params = paramsSchema.safeParse(req.params);
  const body = bodySchema.safeParse(req.body);
  if (!params.success || !body.success) {
    return res.status(400).json({ error: "Invalid role change request." });
  }

  if (params.data.id === req.auth!.userId) {
    return res.status(400).json({ error: "Owners cannot change their own role here." });
  }

  const target = await prisma.user.findUnique({ where: { id: params.data.id } });
  if (!target) {
    return res.status(404).json({ error: "User not found." });
  }

  if (target.role === ROLE.OWNER) {
    return res.status(400).json({ error: "Owner role cannot be changed through this endpoint." });
  }

  const updated = await prisma.user.update({
    where: { id: params.data.id },
    data: { role: body.data.role },
    select: {
      id: true,
      username: true,
      role: true,
      themePreference: true
    }
  });

  await createModerationLog({
    action: body.data.role === ROLE.MODERATOR ? "PROMOTE_USER" : "DEMOTE_USER",
    details: `${req.auth!.username} changed ${target.username} to ${body.data.role}.`,
    actorId: req.auth!.userId,
    targetUserId: target.id
  });

  return res.json({ user: updated });
});

router.get("/me/history", async (req, res) => {
  const userId = req.auth!.userId;
  const [publicMessages, privateMessages, roomMessages] = await Promise.all([
    prisma.message.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: "desc" },
      take: 100
    }),
    prisma.privateMessage.findMany({
      where: {
        OR: [{ senderId: userId }, { recipientId: userId }]
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        sender: { select: { username: true, role: true } },
        recipient: { select: { username: true, role: true } }
      }
    }),
    prisma.roomMessage.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        room: { select: { name: true, inviteCode: true } }
      }
    })
  ]);

  return res.json({ publicMessages, privateMessages, roomMessages });
});

router.get("/:id/history", requireRole([ROLE.MODERATOR, ROLE.OWNER]), async (req, res) => {
  const paramsSchema = z.object({ id: z.string().min(1) });
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  const target = await prisma.user.findUnique({
    where: { id: params.data.id },
    select: { id: true }
  });

  if (!target) {
    return res.status(404).json({ error: "User not found." });
  }

  const [publicMessages, privateMessages, roomMessages] = await Promise.all([
    prisma.message.findMany({
      where: { authorId: params.data.id },
      orderBy: { createdAt: "desc" },
      take: 100
    }),
    prisma.privateMessage.findMany({
      where: {
        OR: [{ senderId: params.data.id }, { recipientId: params.data.id }]
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        sender: { select: { username: true, role: true } },
        recipient: { select: { username: true, role: true } }
      }
    }),
    prisma.roomMessage.findMany({
      where: { authorId: params.data.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        room: { select: { name: true, inviteCode: true } }
      }
    })
  ]);

  return res.json({ publicMessages, privateMessages, roomMessages });
});

router.patch("/me/profile", async (req, res) => {
  const bodySchema = z.object({
    username: z.string().trim().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/).optional()
  });

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid profile payload." });
  }

  if (parsed.data.username) {
    const existingUser = await prisma.user.findFirst({
      where: {
        username: parsed.data.username,
        NOT: { id: req.auth!.userId }
      }
    });

    if (existingUser) {
      return res.status(409).json({ error: "Username is already taken." });
    }
  }

  const user = await prisma.user.update({
    where: { id: req.auth!.userId },
    data: parsed.data,
    select: {
      id: true,
      username: true,
      role: true,
      themePreference: true
    }
  });

  return res.json({ user });
});

router.patch("/me/settings", async (req, res) => {
  const bodySchema = z.object({
    themePreference: z.enum([THEME.DARK, THEME.LIGHT]).optional()
  });

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid settings payload." });
  }

  const user = await prisma.user.update({
    where: { id: req.auth!.userId },
    data: parsed.data,
    select: {
      id: true,
      username: true,
      role: true,
      themePreference: true
    }
  });

  return res.json({ user });
});

export default router;
