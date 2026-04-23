import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { FLAG_STATUS, ROLE } from "../lib/roles.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { getModerationHelperReply } from "../services/aiHelper.js";

const router = Router();

router.use(requireAuth, requireRole([ROLE.MODERATOR, ROLE.OWNER]));

router.get("/logs", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const source = typeof req.query.source === "string" ? req.query.source : "all";

  const [moderationLogs, publicMessages, privateMessages, roomMessages] = await Promise.all([
    prisma.moderationLog.findMany({
      where: search
        ? {
            OR: [
              { action: { contains: search } },
              { details: { contains: search } }
            ]
          }
        : undefined,
      include: {
        actor: { select: { username: true, role: true } },
        targetUser: { select: { username: true, role: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 200
    }),
    source !== "private"
      ? prisma.message.findMany({
          where: search
            ? {
                OR: [
                  { content: { contains: search } },
                  { author: { username: { contains: search } } }
                ]
              }
            : undefined,
          include: {
            author: { select: { username: true, role: true } }
          },
          orderBy: { createdAt: "desc" },
          take: 200
        })
      : Promise.resolve([]),
    source !== "public"
      ? prisma.privateMessage.findMany({
          where: search
            ? {
                OR: [
                  { content: { contains: search } },
                  { sender: { username: { contains: search } } },
                  { recipient: { username: { contains: search } } }
                ]
              }
            : undefined,
          include: {
            sender: { select: { username: true, role: true } },
            recipient: { select: { username: true, role: true } }
          },
          orderBy: { createdAt: "desc" },
          take: 200
        })
      : Promise.resolve([]),
    source === "all"
      ? prisma.roomMessage.findMany({
          where: search
            ? {
                OR: [
                  { content: { contains: search } },
                  { author: { username: { contains: search } } },
                  { room: { name: { contains: search } } },
                  { room: { inviteCode: { contains: search } } }
                ]
              }
            : undefined,
          include: {
            author: { select: { username: true, role: true } },
            room: { select: { id: true, name: true, inviteCode: true } }
          },
          orderBy: { createdAt: "desc" },
          take: 200
        })
      : Promise.resolve([])
  ]);

  return res.json({ moderationLogs, publicMessages, privateMessages, roomMessages });
});

router.get("/flagged", async (_req, res) => {
  const flaggedMessages = await prisma.flaggedMessage.findMany({
    include: {
      message: {
        include: {
          author: {
            select: { username: true, role: true }
          }
        }
      },
      privateMessage: {
        include: {
          sender: { select: { username: true, role: true } },
          recipient: { select: { username: true, role: true } }
        }
      },
      roomMessage: {
        include: {
          author: { select: { username: true, role: true } },
          room: { select: { id: true, name: true, inviteCode: true } }
        }
      },
      reviewedBy: {
        select: { username: true, role: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return res.json({ flaggedMessages });
});

router.post("/flagged/:id/review", async (req, res) => {
  const bodySchema = z.object({
    status: z.enum([FLAG_STATUS.REVIEWED, FLAG_STATUS.DISMISSED])
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid review payload." });
  }

  const flagged = await prisma.flaggedMessage.update({
    where: { id: req.params.id },
    data: {
      status: parsed.data.status,
      reviewedAt: new Date(),
      reviewedById: req.auth!.userId
    }
  });

  return res.json({ flagged });
});

router.post("/ai-helper", async (req, res) => {
  const bodySchema = z.object({
    prompt: z.string().trim().min(3).max(1000)
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Prompt is required." });
  }

  const recentFlagged = await prisma.flaggedMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 10
  });

  const reply = await getModerationHelperReply(parsed.data.prompt, {
    recentFlagged,
    moderator: req.auth
  });

  return res.json({ reply });
});

export default router;
