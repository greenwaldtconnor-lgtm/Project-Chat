import { Server } from "socket.io";
import { prisma } from "../lib/prisma.js";
import { MESSAGE_SOURCE, ROLE, type Role } from "../lib/roles.js";
import { verifyToken } from "../services/auth.js";
import { checkBlockedWords, extractImageSource, isImageSource } from "../services/filter.js";
import { createFlaggedMessage } from "../services/moderation.js";
import { detectToxicity } from "../services/toxicity.js";
import { flags } from "../config/env.js";

const onlineUsers = new Map<string, string>();
const roomSocketChannel = (roomId: string) => `room:${roomId}`;

export function attachSocket(io: Server) {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      socket.data.user = verifyToken(token);
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const authUser = socket.data.user as { userId: string; username: string; role: Role };
    onlineUsers.set(authUser.userId, socket.id);
    io.emit("presence:update", Array.from(onlineUsers.keys()));

    void prisma.chatRoomMember
      .findMany({
        where: { userId: authUser.userId },
        select: { roomId: true }
      })
      .then((memberships) => {
        memberships.forEach(({ roomId }) => {
          socket.join(roomSocketChannel(roomId));
        });
      });

    socket.on("message:public", async (payload: { content?: string; imageUrl?: string }) => {
      const rawContent = payload.content?.trim() ?? "";
      const imageUrl = payload.imageUrl?.trim() || extractImageSource(rawContent) || undefined;
      const textContent = imageUrl && rawContent === imageUrl ? "" : rawContent;
      const filter = checkBlockedWords(textContent, flags.blockedWords);
      if ((!textContent && !imageUrl) || filter.matched || (imageUrl && !isImageSource(imageUrl))) {
        socket.emit("message:error", {
          scope: "public",
          error: imageUrl && !isImageSource(imageUrl)
            ? "Image must be an uploaded file or direct image link."
            : filter.matched
              ? "Message blocked by content filter."
              : "Message cannot be empty."
        });
        return;
      }

      const message = await prisma.message.create({
        data: {
          content: textContent,
          imageUrl,
          normalizedContent: filter.compacted,
          authorId: authUser.userId
        },
        include: {
          author: {
            select: { id: true, username: true, role: true }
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
        io.to("moderators").emit("flagged:new", {
          id: message.id,
          scope: "public",
          content: textContent
        });
      }

      io.emit("message:public", message);
    });

    socket.on("message:private", async (payload: { recipientId: string; content: string }) => {
      const filter = checkBlockedWords(payload.content ?? "", flags.strictBlockedWords);
      if (!payload.content?.trim() || filter.matched || !payload.recipientId || isImageSource(payload.content)) {
        socket.emit("message:error", {
          scope: "private",
          error: isImageSource(payload.content)
            ? "Images are not allowed in private messages."
            : filter.matched
              ? "Private message blocked by strict content filter."
              : "Invalid private message."
        });
        return;
      }

      const recipient = await prisma.user.findUnique({ where: { id: payload.recipientId } });
      if (!recipient) {
        socket.emit("message:error", {
          scope: "private",
          error: "Recipient not found."
        });
        return;
      }

      const message = await prisma.privateMessage.create({
        data: {
          content: payload.content.trim(),
          normalizedContent: filter.compacted,
          senderId: authUser.userId,
          recipientId: payload.recipientId
        },
        include: {
          sender: { select: { id: true, username: true, role: true } },
          recipient: { select: { id: true, username: true, role: true } }
        }
      });

      const toxicity = await detectToxicity(payload.content.trim());
      if (toxicity.flagged) {
        await createFlaggedMessage({
      source: MESSAGE_SOURCE.PRIVATE,
          originalContent: payload.content.trim(),
          normalizedContent: filter.compacted,
          reason: toxicity.reason ?? "Potential toxicity in private message",
          toxicityScore: toxicity.score,
          privateMessageId: message.id
        });
        io.to("moderators").emit("flagged:new", {
          id: message.id,
          scope: "private",
          content: payload.content.trim()
        });
      }

      socket.emit("message:private", message);
      const recipientSocketId = onlineUsers.get(payload.recipientId);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit("message:private", message);
      }
      io.to("moderators").emit("message:private:logged", message);
    });

    socket.on("room:join", async (payload: { roomId: string }) => {
      if (!payload.roomId) {
        return;
      }

      const membership = await prisma.chatRoomMember.findUnique({
        where: {
          roomId_userId: {
            roomId: payload.roomId,
            userId: authUser.userId
          }
        }
      });

      if (membership) {
        socket.join(roomSocketChannel(payload.roomId));
      }
    });

    socket.on("message:room", async (payload: { roomId: string; content?: string; imageUrl?: string }) => {
      const rawContent = payload.content?.trim() ?? "";
      const imageUrl = payload.imageUrl?.trim() || extractImageSource(rawContent) || undefined;
      const textContent = imageUrl && rawContent === imageUrl ? "" : rawContent;
      const filter = checkBlockedWords(textContent, flags.blockedWords);
      if ((!textContent && !imageUrl) || filter.matched || !payload.roomId || (imageUrl && !isImageSource(imageUrl))) {
        socket.emit("message:error", {
          scope: "room",
          error: imageUrl && !isImageSource(imageUrl)
            ? "Image must be an uploaded file or direct image link."
            : filter.matched
              ? "Room message blocked by content filter."
              : "Invalid room message."
        });
        return;
      }

      const membership = await prisma.chatRoomMember.findUnique({
        where: {
          roomId_userId: {
            roomId: payload.roomId,
            userId: authUser.userId
          }
        }
      });

      if (!membership) {
        socket.emit("message:error", {
          scope: "room",
          error: "Join the room before sending messages."
        });
        return;
      }

      const message = await prisma.roomMessage.create({
        data: {
          content: textContent,
          imageUrl,
          normalizedContent: filter.compacted,
          roomId: payload.roomId,
          authorId: authUser.userId
        },
        include: {
          author: {
            select: { id: true, username: true, role: true }
          },
          room: {
            select: { id: true, name: true, inviteCode: true, imageUrl: true }
          }
        }
      });

      await prisma.chatRoom.update({
        where: { id: payload.roomId },
        data: { updatedAt: new Date() }
      });

      const toxicity = await detectToxicity(textContent);
      if (toxicity.flagged) {
        await createFlaggedMessage({
          source: MESSAGE_SOURCE.ROOM,
          originalContent: textContent,
          normalizedContent: filter.compacted,
          reason: toxicity.reason ?? "Potential toxicity in room message",
          toxicityScore: toxicity.score,
          roomMessageId: message.id
        });
        io.to("moderators").emit("flagged:new", {
          id: message.id,
          scope: "room",
          content: textContent
        });
      }

      io.to(roomSocketChannel(payload.roomId)).emit("message:room", message);
    });

    if (authUser.role === ROLE.MODERATOR || authUser.role === ROLE.OWNER) {
      socket.join("moderators");
    }

    socket.on("disconnect", () => {
      onlineUsers.delete(authUser.userId);
      io.emit("presence:update", Array.from(onlineUsers.keys()));
    });
  });
}
