import { prisma } from "../lib/prisma.js";
import type { Role } from "../lib/roles.js";
import { ROLE } from "../lib/roles.js";

export async function createModerationLog(input: {
  action: string;
  details: string;
  actorId?: string;
  targetUserId?: string;
  publicMessageId?: string;
  privateMessageId?: string;
  roomMessageId?: string;
}) {
  await prisma.moderationLog.create({
    data: input
  });
}

export async function createFlaggedMessage(input: {
  source: string;
  originalContent: string;
  normalizedContent: string;
  reason: string;
  matchedRule?: string;
  toxicityScore?: number;
  messageId?: string;
  privateMessageId?: string;
  roomMessageId?: string;
}) {
  await prisma.flaggedMessage.create({
    data: input
  });
}

export function canModerate(role: Role) {
  return role === ROLE.MODERATOR || role === ROLE.OWNER;
}
