import { useEffect, useRef } from "react";
import { RoleBadge } from "./RoleBadge";
import type { Role } from "../context/AuthContext";

type ChatUser = {
  id: string;
  username: string;
  role: Role;
};

type PublicMessage = {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  author: ChatUser;
};

type PrivateMessage = {
  id: string;
  content: string;
  createdAt: string;
  deletedAt?: string | null;
  sender: ChatUser;
  recipient: ChatUser;
};

type RoomMessage = {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  author: ChatUser;
  room: {
    id: string;
    name: string;
    inviteCode: string;
  };
};

export function MessageList({
  scope,
  messages,
  currentUserId,
  currentUsername,
  highlightMentions
}: {
  scope: "public" | "private" | "room";
  messages: Array<PublicMessage | PrivateMessage | RoomMessage>;
  currentUserId: string;
  currentUsername: string;
  highlightMentions: boolean;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }

    list.scrollTo({
      top: list.scrollHeight,
      behavior: "smooth"
    });
  }, [messages]);

  return (
    <div ref={listRef} className="message-list">
      {messages.map((message) => {
        const isPrivate = scope === "private";
        const isRoom = scope === "room";
        const author = isPrivate
          ? (message as PrivateMessage).sender
          : isRoom
            ? (message as RoomMessage).author
            : (message as PublicMessage).author;
        const isMine = author.id === currentUserId;
        const mentionsMe = highlightMentions && message.content.toLowerCase().includes(`@${currentUsername.toLowerCase()}`);

        return (
          <article key={message.id} className={`message-card ${isMine ? "mine" : ""} ${mentionsMe ? "mention" : ""}`}>
            <div className="message-head">
              <div className="message-author">
                <strong>{author.username}</strong>
                <RoleBadge role={author.role} />
                {isPrivate ? (
                  <span className="message-target">
                    to {(message as PrivateMessage).recipient.username}
                  </span>
                ) : isRoom ? (
                  <span className="message-target">room {(message as RoomMessage).room.name}</span>
                ) : null}
              </div>
              <time>{new Date(message.createdAt).toLocaleString()}</time>
            </div>
            {message.content ? <p>{message.content}</p> : null}
            {"imageUrl" in message && message.imageUrl ? (
              <img className="message-image" src={message.imageUrl} alt="Shared in chat" loading="lazy" />
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
