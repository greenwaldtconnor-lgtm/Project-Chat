import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api/client";
import { RoleBadge } from "./RoleBadge";
import type { User } from "../context/AuthContext";
import { LogsPanel } from "./LogsPanel";
import { FlaggedPanel } from "./FlaggedPanel";

type AdminTab = "overview" | "users" | "rooms" | "moderation";

type HistoryPayload = {
  publicMessages: Array<{ id: string; content: string; createdAt: string }>;
  privateMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    sender: { username: string };
    recipient: { username: string };
  }>;
  roomMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    room: { name: string; inviteCode: string };
  }>;
};

type AdminRoom = {
  id: string;
  name: string;
  inviteCode: string;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  owner: { id: string; username: string; role: string };
  memberCount: number;
  members: Array<{
    joinedAt: string;
    user: { id: string; username: string; role: string };
  }>;
};

type LogsPayload = {
  moderationLogs: Array<{ id: string; action: string; details: string; createdAt: string }>;
  publicMessages: Array<{ id: string; content: string; createdAt: string; author: { username: string; role: string } }>;
  privateMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    sender: { username: string };
    recipient: { username: string };
  }>;
  roomMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: { username: string; role: string };
    room: { id: string; name: string; inviteCode: string };
  }>;
};

type FlaggedItem = {
  id: string;
  reason: string;
  status: string;
  source: string;
  originalContent: string;
  toxicityScore?: number | null;
  createdAt: string;
};

export function AdminPanel({
  isOpen,
  user,
  token,
  users,
  logs,
  flaggedMessages,
  logSearch,
  logSource,
  onSearchLogs,
  onSourceChange,
  onChangeRole,
  onDeleteRoom,
  onDeletePublic,
  onDeletePrivate,
  onReviewFlag,
  onClose
}: {
  isOpen: boolean;
  user: User;
  token: string | null;
  users: User[];
  logs: LogsPayload | null;
  flaggedMessages: FlaggedItem[];
  logSearch: string;
  logSource: string;
  onSearchLogs: (value: string) => void;
  onSourceChange: (value: string) => void;
  onChangeRole: (userId: string, role: "CHATTER" | "MODERATOR") => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
  onDeletePublic: (id: string) => Promise<void>;
  onDeletePrivate: (id: string) => Promise<void>;
  onReviewFlag: (id: string, status: "REVIEWED" | "DISMISSED") => Promise<void>;
  onClose: () => void;
}) {
  const [selectedTab, setSelectedTab] = useState<AdminTab>("overview");
  const [userSearch, setUserSearch] = useState("");
  const [roomSearch, setRoomSearch] = useState("");
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [selectedUserHistory, setSelectedUserHistory] = useState<HistoryPayload | null>(null);
  const [historyLoadingFor, setHistoryLoadingFor] = useState<string | null>(null);
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !token) {
      return;
    }

    setRoomsLoading(true);
    void apiFetch<{ rooms: AdminRoom[] }>("/rooms/admin/all", { token })
      .then((data) => setRooms(data.rooms))
      .finally(() => setRoomsLoading(false));
  }, [isOpen, token]);

  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    if (!query) {
      return users;
    }

    return users.filter((entry) => entry.username.toLowerCase().includes(query) || entry.role.toLowerCase().includes(query));
  }, [userSearch, users]);

  const filteredRooms = useMemo(() => {
    const query = roomSearch.trim().toLowerCase();
    if (!query) {
      return rooms;
    }

    return rooms.filter(
      (room) =>
        room.name.toLowerCase().includes(query) ||
        room.owner.username.toLowerCase().includes(query) ||
        room.inviteCode.toLowerCase().includes(query)
    );
  }, [roomSearch, rooms]);

  const recentActivity = logs?.moderationLogs.slice(0, 5) ?? [];
  const pendingFlags = flaggedMessages.filter((item) => item.status === "PENDING").length;

  async function handleOpenHistory(targetUserId: string) {
    if (!token) {
      return;
    }

    setHistoryLoadingFor(targetUserId);
    try {
      const data = await apiFetch<HistoryPayload>(`/users/${targetUserId}/history`, { token });
      setSelectedUserHistory(data);
    } finally {
      setHistoryLoadingFor(null);
    }
  }

  if (!isOpen) {
    return null;
  }

  return (
    <div className="overlay">
      <div className="settings-shell modal admin-shell">
        <div className="modal-head">
          <h2>Admin Panel</h2>
          <div className="settings-head-actions">
            <button onClick={onClose}>Close</button>
          </div>
        </div>

        <div className="settings-layout">
          <aside className="settings-sidebar">
            {[
              ["overview", "Overview"],
              ["users", "Users"],
              ["rooms", "Rooms"],
              ["moderation", "Moderation"]
            ].map(([id, label]) => (
              <button
                key={id}
                className={selectedTab === id ? "settings-nav-item active" : "settings-nav-item"}
                onClick={() => setSelectedTab(id as AdminTab)}
              >
                <span>{label}</span>
              </button>
            ))}
          </aside>

          <section className="settings-main">
            {selectedTab === "overview" ? (
              <div className="settings-section-stack">
                <section className="settings-card admin-stats-grid">
                  <div className="admin-stat-card">
                    <strong>Total users</strong>
                    <span>{users.length}</span>
                  </div>
                  <div className="admin-stat-card">
                    <strong>Total rooms</strong>
                    <span>{rooms.length}</span>
                  </div>
                  <div className="admin-stat-card">
                    <strong>Pending flags</strong>
                    <span>{pendingFlags}</span>
                  </div>
                </section>

                <section className="settings-card">
                  <h3>Recent activity</h3>
                  <div className="admin-list">
                    {recentActivity.length ? (
                      recentActivity.map((item) => (
                        <div key={item.id} className="history-item">
                          <strong>{item.action}</strong>
                          <time>{new Date(item.createdAt).toLocaleString()}</time>
                          <p>{item.details}</p>
                        </div>
                      ))
                    ) : (
                      <p className="section-label">No recent activity loaded.</p>
                    )}
                  </div>
                </section>
              </div>
            ) : null}

            {selectedTab === "users" ? (
              <div className="settings-section-stack">
                <section className="settings-card">
                  <h3>Users</h3>
                  <input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Search users" />
                  <div className="admin-list">
                    {filteredUsers.map((entry) => {
                      const isSelf = entry.id === user.id;
                      return (
                        <div key={entry.id} className="admin-row-card">
                          <div className="admin-row-main">
                            <div>
                              <strong>{entry.username}</strong>
                              <p className="section-label">Theme: {entry.themePreference}</p>
                            </div>
                            <RoleBadge role={entry.role} />
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="secondary-button"
                              onClick={() => void handleOpenHistory(entry.id)}
                              disabled={historyLoadingFor === entry.id}
                            >
                              {historyLoadingFor === entry.id ? "Loading..." : "View history"}
                            </button>
                            {user.role === "OWNER" && !isSelf && entry.role !== "OWNER" ? (
                              entry.role === "CHATTER" ? (
                                <button onClick={() => void onChangeRole(entry.id, "MODERATOR")}>Promote</button>
                              ) : (
                                <button onClick={() => void onChangeRole(entry.id, "CHATTER")}>Demote</button>
                              )
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {selectedUserHistory ? (
                  <section className="settings-card">
                    <h3>User message history</h3>
                    <div className="history-grid admin-history-grid">
                      <section className="history-column">
                        <strong>Public</strong>
                        {selectedUserHistory.publicMessages.map((message) => (
                          <div key={message.id} className="history-item">
                            <time>{new Date(message.createdAt).toLocaleString()}</time>
                            <p>{message.content}</p>
                          </div>
                        ))}
                      </section>
                      <section className="history-column">
                        <strong>Private</strong>
                        {selectedUserHistory.privateMessages.map((message) => (
                          <div key={message.id} className="history-item">
                            <time>{new Date(message.createdAt).toLocaleString()}</time>
                            <p>{message.sender.username} to {message.recipient.username}: {message.content}</p>
                          </div>
                        ))}
                      </section>
                      <section className="history-column">
                        <strong>Rooms</strong>
                        {selectedUserHistory.roomMessages.map((message) => (
                          <div key={message.id} className="history-item">
                            <time>{new Date(message.createdAt).toLocaleString()}</time>
                            <p>{message.room.name}: {message.content}</p>
                          </div>
                        ))}
                      </section>
                    </div>
                  </section>
                ) : null}
              </div>
            ) : null}

            {selectedTab === "rooms" ? (
              <section className="settings-card">
                <h3>Rooms</h3>
                <input value={roomSearch} onChange={(event) => setRoomSearch(event.target.value)} placeholder="Search rooms" />
                <div className="admin-list">
                  {roomsLoading ? <p className="section-label">Loading rooms...</p> : null}
                  {filteredRooms.map((room) => (
                    <div key={room.id} className="admin-row-card">
                      <div className="admin-row-main">
                        <div>
                          <strong>{room.name}</strong>
                          <p className="section-label">
                            Owner: {room.owner.username} · Members: {room.memberCount}
                          </p>
                        </div>
                        {room.imageUrl ? <img className="admin-room-thumb" src={room.imageUrl} alt="" /> : null}
                      </div>
                      <div className="admin-row-actions">
                        <button
                          className="secondary-button"
                          onClick={() => setExpandedRoomId((current) => (current === room.id ? null : room.id))}
                        >
                          {expandedRoomId === room.id ? "Hide members" : "View members"}
                        </button>
                        {user.role === "OWNER" ? <button onClick={() => void onDeleteRoom(room.id)}>Delete room</button> : null}
                      </div>
                      {expandedRoomId === room.id ? (
                        <div className="admin-members-list">
                          {room.members.map((member) => (
                            <div key={member.user.id} className="history-item">
                              <strong>{member.user.username}</strong>
                              <p className="section-label">
                                {member.user.role} · Joined {new Date(member.joinedAt).toLocaleString()}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {selectedTab === "moderation" ? (
              <div className="settings-section-stack admin-moderation-stack">
                <LogsPanel
                  visible={true}
                  logs={logs}
                  search={logSearch}
                  source={logSource}
                  onSearchChange={onSearchLogs}
                  onSourceChange={onSourceChange}
                  onDeletePublic={onDeletePublic}
                  onDeletePrivate={onDeletePrivate}
                />
                <FlaggedPanel visible={true} items={flaggedMessages} onReview={onReviewFlag} />
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
