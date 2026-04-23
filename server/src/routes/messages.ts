import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { MESSAGE_SOURCE, ROLE } from "../lib/roles.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { checkBlockedWords, extractImageSource, isImageSource } from "../services/filter.js";
import { createFlaggedMessage, createModerationLog } from "../services/moderation.js";
import { detectToxicity } from "../services/toxicity.js";
import { flags } from "../config/env.js";

const router = Router();

const publicMessageSchema = z.object({
  content: z.string().trim().max(1000).default(""),
  imageUrl: z.string().trim().max(4_000_000).optional().or(z.literal(""))
});
const privateMessageSchema = z.object({
  content: z.string().trim().min(1).max(1000)
});
const idParamSchema = z.object({
  id: z.string().min(1)
});

router.use(requireAuth);

router.get("/public", async (_req, res) => {
  const messages = await prisma.message.findMany({
    orderBy: { createdAt: "asc" },
    take: 200,
    include: {
      author: {
        select: {
          id: true,
          username: true,
          role: true
        }
      }
    }
  });

  return res.json({ messages });
});

router.post("/public", async (req, res) => {
  const parsed = publicMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Message must include text and/or a valid image link." });
  }

  const content = parsed.data.content.trim();
  const imageUrl = parsed.data.imageUrl?.trim() || extractImageSource(content) || undefined;
  const textContent = imageUrl && content === imageUrl ? "" : content;
  if (imageUrl && !isImageSource(imageUrl)) {
    return res.status(400).json({ error: "Image must be an uploaded file or direct image link." });
  }
  if (!textContent && !imageUrl) {
    return res.status(400).json({ error: "Message must include text and/or a valid image link." });
  }

  const filter = checkBlockedWords(textContent, flags.blockedWords);
  if (filter.matched) {
    return res.status(400).json({
      error: "Message blocked by content filter.",
      filter
    });
  }

  const message = await prisma.message.create({
    data: {
      content: textContent,
      imageUrl,
      normalizedContent: filter.compacted,
      authorId: req.auth!.userId
    },
    include: {
      author: {
        select: {
          id: true,
          username: true,
          role: true
        }
      }
    }
  });

  const toxicity = await detectToxicity(textContent);
  if (toxicity.flagged) {
    await createFlaggedMessage({
      source: MESSAGE_SOURCE.PUBLIC,
      originalContent: textContent,
      normalizedContent: filter.compacted,
      reason: toxicity.reason ?? "Potential toxicity",
      toxicityScore: toxicity.score,
      messageId: message.id
    });
  }

  return res.status(201).json({ message, flagged: toxicity.flagged });
});

router.delete("/public/:id", requireRole([ROLE.MODERATOR, ROLE.OWNER]), async (req, res) => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    return res.status(400).json({ error: "Invalid message id." });
  }

  const message = await prisma.message.findUnique({
    where: { id: params.data.id },
    include: { author: true }
  });
  if (!message) {
    return res.status(404).json({ error: "Message not found." });
  }

  const updated = await prisma.message.update({
    where: { id: message.id },
    data: {
      deletedAt: new Date(),
      content: "[Message removed by moderation]"
    },
    include: {
      author: {
        select: { id: true, username: true, role: true }
      }
    }
  });

  await createModerationLog({
    action: "DELETE_PUBLIC_MESSAGE",
    details: `${req.auth!.username} deleted a public message from ${message.author.username}.`,
    actorId: req.auth!.userId,
    publicMessageId: message.id,
    targetUserId: message.authorId
  });

  return res.json({ message: updated });
});

router.get("/private/:userId", async (req, res) => {
  const otherUserId = req.params.userId;
  const userId = req.auth!.userId;

  const messages = await prisma.privateMessage.findMany({
    where: {
      OR: [
        { senderId: userId, recipientId: otherUserId },
        { senderId: otherUserId, recipientId: userId }
      ]
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: {
      sender: { select: { id: true, username: true, role: true } },
      recipient: { select: { id: true, username: true, role: true } }
    }
  });

  return res.json({ messages });
});

router.post("/private/:userId", async (req, res) => {
  const parsed = privateMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Message must be between 1 and 1000 characters." });
  }

  if (isImageSource(parsed.data.content)) {
    return res.status(400).json({ error: "Images are not allowed in private messages." });
  }

  const recipient = await prisma.user.findUnique({ where: { id: req.params.userId } });
  if (!recipient) {
    return res.status(404).json({ error: "Recipient not found." });
  }

  const filter = checkBlockedWords(parsed.data.content, flags.strictBlockedWords);
  if (filter.matched) {
    return res.status(400).json({
      error: "Private message blocked by strict content filter.",
      filter
    });
  }

  const message = await prisma.privateMessage.create({
    data: {
      content: parsed.data.content,
      normalizedContent: filter.compacted,
      senderId: req.auth!.userId,
      recipientId: recipient.id
    },
    include: {
      sender: { select: { id: true, username: true, role: true } },
      recipient: { select: { id: true, username: true, role: true } }
    }
  });

  const toxicity = await detectToxicity(parsed.data.content);
  if (toxicity.flagged) {
    await createFlaggedMessage({
      source: MESSAGE_SOURCE.PRIVATE,
      originalContent: parsed.data.content,
      normalizedContent: filter.compacted,
      reason: toxicity.reason ?? "Potential toxicity in private message",
      toxicityScore: toxicity.score,
      privateMessageId: message.id
    });
  }

  return res.status(201).json({ message, flagged: toxicity.flagged });
});

router.delete("/private/:id", requireRole([ROLE.MODERATOR, ROLE.OWNER]), async (req, res) => {
  const params = idParamSchema.safeParse(req.params);
  if (!params.success) {
    return res.status(400).json({ error: "Invalid message id." });
  }

  const message = await prisma.privateMessage.findUnique({
    where: { id: params.data.id },
    include: { sender: true, recipient: true }
  });
  if (!message) {
    return res.status(404).json({ error: "Private message not found." });
  }

  const updated = await prisma.privateMessage.update({
    where: { id: message.id },
    data: {
      deletedAt: new Date(),
      content: "[Private message removed by moderation]"
    },
    include: {
      sender: { select: { id: true, username: true, role: true } },
      recipient: { select: { id: true, username: true, role: true } }
    }
  });

  await createModerationLog({
    action: "DELETE_PRIVATE_MESSAGE",
    details: `${req.auth!.username} deleted a private message from ${message.sender.username} to ${message.recipient.username}.`,
    actorId: req.auth!.userId,
    privateMessageId: message.id,
    targetUserId: message.senderId
  });

  return res.json({ message: updated });
});

export default router;
