import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { ROLE } from "../lib/roles.js";
import { isImageSource } from "../services/filter.js";
import { createModerationLog } from "../services/moderation.js";

const router = Router();

const createRoomSchema = z.object({
  name: z.string().trim().min(2).max(40),
  imageUrl: z.string().trim().max(4_000_000).optional().or(z.literal(""))
});

const joinRoomSchema = z.object({
  code: z.string().trim().min(4).max(12)
});

const roomMessageParamsSchema = z.object({
  roomId: z.string().min(1)
});

function roomSummarySelect(userId: string) {
  return {
    id: true,
    name: true,
    inviteCode: true,
    imageUrl: true,
    createdAt: true,
    ownerId: true,
    owner: {
      select: {
        id: true,
        username: true,
        role: true
      }
    },
    _count: {
      select: {
        members: true
      }
    },
    members: {
      where: {
        userId
      },
      select: {
        userId: true
      }
    }
  } as const;
}

async function generateInviteCode() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomBytes(3).toString("hex").toUpperCase();
    const existing = await prisma.chatRoom.findUnique({
      where: { inviteCode: code },
      select: { id: true }
    });
    if (!existing) {
      return code;
    }
  }

  throw new Error("Unable to generate a unique invite code.");
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  const rooms = await prisma.chatRoom.findMany({
    where: {
      members: {
        some: {
          userId: req.auth!.userId
        }
      }
    },
    orderBy: { updatedAt: "desc" },
    select: roomSummarySelect(req.auth!.userId)
  });

  return res.json({
    rooms: rooms.map((room) => ({
      ...room,
      memberCount: room._count.members,
      joined: room.members.length > 0
    }))
  });
});

router.post("/", async (req, res) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Room name must be between 2 and 40 characters." });
  }

  const inviteCode = await generateInviteCode();
  const imageUrl = parsed.data.imageUrl?.trim() || undefined;
  if (imageUrl && !isImageSource(imageUrl)) {
    return res.status(400).json({ error: "Room image must be an uploaded file or direct image link." });
  }
  const room = await prisma.chatRoom.create({
    data: {
      name: parsed.data.name,
      inviteCode,
      imageUrl,
      ownerId: req.auth!.userId,
      members: {
        create: {
          userId: req.auth!.userId
        }
      }
    },
    select: roomSummarySelect(req.auth!.userId)
  });

  return res.status(201).json({
    room: {
      ...room,
      memberCount: room._count.members,
      joined: true
    }
  });
});

router.post("/join", async (req, res) => {
  const parsed = joinRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invite code is required." });
  }

  const room = await prisma.chatRoom.findUnique({
    where: { inviteCode: parsed.data.code.toUpperCase() },
    select: roomSummarySelect(req.auth!.userId)
  });

  if (!room) {
    return res.status(404).json({ error: "Room code not found." });
  }

  if (!room.members.length) {
    await prisma.chatRoomMember.create({
      data: {
        roomId: room.id,
        userId: req.auth!.userId
      }
    });
  }

  const refreshed = await prisma.chatRoom.findUniqueOrThrow({
    where: { id: room.id },
    select: roomSummarySelect(req.auth!.userId)
  });

  return res.json({
    room: {
      ...refreshed,
      memberCount: refreshed._count.members,
      joined: true
    }
  });
});

router.get("/:roomId/messages", async (req, res) => {
  const params = roomMessageParamsSchema.safeParse(req.params);
  if (!params.success) {
    return res.status(400).json({ error: "Invalid room id." });
  }

  const membership = await prisma.chatRoomMember.findUnique({
    where: {
      roomId_userId: {
        roomId: params.data.roomId,
        userId: req.auth!.userId
      }
    }
  });

  if (!membership) {
    return res.status(403).json({ error: "Join this room before viewing messages." });
  }

  const messages = await prisma.roomMessage.findMany({
    where: {
      roomId: params.data.roomId
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: {
      author: {
        select: {
          id: true,
          username: true,
          role: true
        }
      },
      room: {
        select: {
          id: true,
          name: true,
          inviteCode: true,
          imageUrl: true
        }
      }
    }
  });

  return res.json({ messages });
});

router.get("/admin/all", requireRole([ROLE.MODERATOR, ROLE.OWNER]), async (_req, res) => {
  const rooms = await prisma.chatRoom.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      inviteCode: true,
      imageUrl: true,
      createdAt: true,
      updatedAt: true,
      ownerId: true,
      owner: {
        select: {
          id: true,
          username: true,
          role: true
        }
      },
      members: {
        orderBy: {
          joinedAt: "asc"
        },
        select: {
          joinedAt: true,
          user: {
            select: {
              id: true,
              username: true,
              role: true
            }
          }
        }
      },
      _count: {
        select: {
          members: true
        }
      }
    }
  });

  return res.json({
    rooms: rooms.map((room) => ({
      ...room,
      memberCount: room._count.members
    }))
  });
});

router.delete("/:roomId", requireRole([ROLE.OWNER]), async (req, res) => {
  const params = roomMessageParamsSchema.safeParse(req.params);
  if (!params.success) {
    return res.status(400).json({ error: "Invalid room id." });
  }

  const room = await prisma.chatRoom.findUnique({
    where: { id: params.data.roomId },
    include: {
      owner: {
        select: {
          id: true,
          username: true
        }
      }
    }
  });

  if (!room) {
    return res.status(404).json({ error: "Room not found." });
  }

  await prisma.chatRoom.delete({
    where: { id: room.id }
  });

  await createModerationLog({
    action: "DELETE_ROOM",
    details: `${req.auth!.username} deleted room ${room.name} owned by ${room.owner.username}.`,
    actorId: req.auth!.userId,
    targetUserId: room.ownerId
  });

  return res.json({ deletedRoomId: room.id });
});

export default router;
