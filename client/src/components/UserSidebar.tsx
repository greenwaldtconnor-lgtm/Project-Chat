import { useRef, useState } from "react";
import { RoleBadge } from "./RoleBadge";
import type { Role, User } from "../context/AuthContext";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

type RoomSummary = {
  id: string;
  name: string;
  inviteCode: string;
  imageUrl?: string | null;
  owner: { username: string };
  memberCount: number;
};

function PublicIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.25C16.83 3.25 20.75 7.17 20.75 12C20.75 16.83 16.83 20.75 12 20.75C7.17 20.75 3.25 16.83 3.25 12C3.25 7.17 7.17 3.25 12 3.25Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 12H17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 3.6C14.05 5.7 15.2 8.77 15.2 12C15.2 15.23 14.05 18.3 12 20.4C9.95 18.3 8.8 15.23 8.8 12C8.8 8.77 9.95 5.7 12 3.6Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function RoomsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 7.5H19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4.5 12H19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4.5 16.5H19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 4.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 4.5V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function FriendsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16.5" cy="10.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4.5 18C4.5 15.51 6.51 13.5 9 13.5C11.49 13.5 13.5 15.51 13.5 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14 18C14 16.07 15.57 14.5 17.5 14.5C19.43 14.5 21 16.07 21 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {collapsed ? (
        <path d="M9 6L15 12L9 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M15 6L9 12L15 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 5.25H7.75C6.65 5.25 5.75 6.15 5.75 7.25V16.75C5.75 17.85 6.65 18.75 7.75 18.75H10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13 8L17 12L13 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 12H17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function UserSidebar({
  currentUser,
  users,
  rooms,
  onlineUserIds,
  activeDmUserId,
  activeRoomId,
  profilePicture,
  bio,
  statusMessage,
  onlineStatus,
  dmPermission,
  isMobile,
  mobileOpen,
  collapsed,
  onCloseMobile,
  onToggleCollapsed,
  onSelectPublic,
  onSelectRoom,
  onCreateRoom,
  onJoinRoom,
  onSelectDm,
  onChangeRole,
  onLogout
}: {
  currentUser: User;
  users: User[];
  rooms: RoomSummary[];
  onlineUserIds: string[];
  activeDmUserId: string | null;
  activeRoomId: string | null;
  profilePicture: string;
  bio: string;
  statusMessage: string;
  onlineStatus: "online" | "idle" | "invisible";
  dmPermission: "everyone" | "friends" | "nobody";
  isMobile: boolean;
  mobileOpen: boolean;
  collapsed: boolean;
  onCloseMobile: () => void;
  onToggleCollapsed: () => void;
  onSelectPublic: () => void;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (name: string, imageUrl?: string) => void;
  onJoinRoom: (code: string) => void;
  onSelectDm: (userId: string) => void;
  onChangeRole: (userId: string, role: Extract<Role, "CHATTER" | "MODERATOR">) => void;
  onLogout: () => void;
}) {
  const roomImageInputRef = useRef<HTMLInputElement | null>(null);
  const [roomsOpen, setRoomsOpen] = useState(true);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createImageUrl, setCreateImageUrl] = useState("");
  const [createImageName, setCreateImageName] = useState("");
  const [createError, setCreateError] = useState("");
  const [joinCode, setJoinCode] = useState("");

  async function handleRoomImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setCreateError("Please choose an image file for the room cover.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setCreateError("Please choose a room image under 2 MB.");
      event.target.value = "";
      return;
    }

    setCreateError("");
    setCreateImageName(file.name);
    setCreateImageUrl(await fileToDataUrl(file));
  }

  function clearRoomImage() {
    setCreateImageUrl("");
    setCreateImageName("");
    if (roomImageInputRef.current) {
      roomImageInputRef.current.value = "";
    }
  }

  function expandToPublic() {
    setRoomsOpen(true);
    setFriendsOpen(false);
    onSelectPublic();
    onToggleCollapsed();
  }

  function expandToRooms() {
    setRoomsOpen(true);
    setFriendsOpen(false);
    onToggleCollapsed();
  }

  function expandToFriends() {
    setRoomsOpen(false);
    setFriendsOpen(true);
    onToggleCollapsed();
  }

  return (
    <aside
      className={
        isMobile ? (mobileOpen ? "sidebar mobile-sidebar mobile-open" : "sidebar mobile-sidebar") : collapsed ? "sidebar collapsed-sidebar" : "sidebar"
      }
    >
      {isMobile ? (
        <div className="mobile-sidebar-head">
          <strong>ProjectChat</strong>
          <button className="secondary-button" type="button" onClick={onCloseMobile}>
            Close
          </button>
        </div>
      ) : null}
      {!isMobile ? (
        <div className="sidebar-collapse-row">
          <button
            className={collapsed ? "secondary-button collapse-button collapse-icon-button" : "secondary-button collapse-button"}
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <CollapseIcon collapsed={true} /> : "Collapse"}
          </button>
        </div>
      ) : null}
      {collapsed ? (
        <div className="collapsed-sidebar-body">
          <button
            className={!activeDmUserId && !activeRoomId ? "nav-item active collapsed-nav-item collapsed-icon-button" : "nav-item collapsed-nav-item collapsed-icon-button"}
            onClick={expandToPublic}
            aria-label="Public chat"
            title="Public chat"
          >
            <PublicIcon />
          </button>
          <button
            className={activeRoomId ? "nav-item active collapsed-nav-item collapsed-icon-button" : "nav-item collapsed-nav-item collapsed-icon-button"}
            onClick={expandToRooms}
            type="button"
            aria-label="Private rooms"
            title="Private rooms"
          >
            <RoomsIcon />
          </button>
          <button
            className={activeDmUserId ? "nav-item active collapsed-nav-item collapsed-icon-button" : "nav-item collapsed-nav-item collapsed-icon-button"}
            onClick={expandToFriends}
            type="button"
            aria-label="Friends"
            title="Friends"
          >
            <FriendsIcon />
          </button>
          <div className="collapsed-sidebar-footer">
            <div className={`profile-avatar collapsed-profile-avatar ${profilePicture ? "has-image" : ""}`} title={currentUser.username}>
              {profilePicture ? <img src={profilePicture} alt="" /> : <span>{currentUser.username.slice(0, 1).toUpperCase()}</span>}
            </div>
            <button
              className="secondary-button collapse-button collapse-icon-button"
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
            >
              <LogoutIcon />
            </button>
          </div>
        </div>
      ) : (
        <>
      <div className="sidebar-section">
        <p className="section-label">Spaces</p>
        <button className={!activeDmUserId && !activeRoomId ? "nav-item active" : "nav-item"} onClick={onSelectPublic}>
          Public chat
        </button>
        <button className="nav-item friends-button" onClick={() => setRoomsOpen((current) => !current)}>
          <span>Private rooms</span>
          <span>{roomsOpen ? "Hide" : "Show"}</span>
        </button>
        {roomsOpen ? (
          <div className="friends-list">
            <div className="room-form room-form-stack">
              <input value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder="New room name" />
              <input
                ref={roomImageInputRef}
                className="composer-file-input"
                type="file"
                accept="image/*"
                onChange={(event) => void handleRoomImageChange(event)}
              />
              <div className="composer-image-row">
                <button className="secondary-button" type="button" onClick={() => roomImageInputRef.current?.click()}>
                  Choose room image
                </button>
                <span className="section-label">{createImageName || "No room image selected"}</span>
                {createImageUrl ? (
                  <button className="secondary-button" type="button" onClick={clearRoomImage}>
                    Clear
                  </button>
                ) : null}
              </div>
              {createError ? <span className="error-text">{createError}</span> : null}
              <button
                onClick={() => {
                  if (!createName.trim()) {
                    return;
                  }
                  onCreateRoom(createName, createImageUrl || undefined);
                  setCreateName("");
                  clearRoomImage();
                }}
              >
                Create room
              </button>
            </div>
            <div className="room-form">
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="Join with code" />
              <button
                className="secondary-button"
                onClick={() => {
                  if (!joinCode.trim()) {
                    return;
                  }
                  onJoinRoom(joinCode);
                  setJoinCode("");
                }}
              >
                Join
              </button>
            </div>
            {rooms.map((room) => (
              <button
                key={room.id}
                className={activeRoomId === room.id ? "nav-item active room-button" : "nav-item room-button"}
                onClick={() => onSelectRoom(room.id)}
              >
                <span className="room-button-copy">
                  <span>{room.name}</span>
                  <span className="section-label">
                    {room.inviteCode} · {room.memberCount}
                  </span>
                </span>
                {room.imageUrl ? <img className="room-thumb" src={room.imageUrl} alt="" /> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="sidebar-section">
        <button className="nav-item friends-button" onClick={() => setFriendsOpen((current) => !current)}>
          <span>Friends</span>
          <span>{friendsOpen ? "Hide" : "Show"}</span>
        </button>
        {friendsOpen ? (
          <div className="friends-list">
            {users.map((user) => {
              const isOnline = onlineUserIds.includes(user.id);
              const isMe = user.id === currentUser.id;
              return (
                <div key={user.id} className={`user-row ${activeDmUserId === user.id ? "active" : ""}`}>
                  <button className="user-select" onClick={() => onSelectDm(user.id)} disabled={dmPermission === "nobody"}>
                    <span className={`presence ${isOnline ? "online" : "offline"}`} />
                    <span>
                      {user.username}
                      {isMe ? " (you)" : ""}
                    </span>
                  </button>
                  <RoleBadge role={user.role} />
                  {currentUser.role === "OWNER" && !isMe && user.role !== "OWNER" ? (
                    <div className="role-actions">
                      {user.role === "CHATTER" ? (
                        <button onClick={() => onChangeRole(user.id, "MODERATOR")}>Promote</button>
                      ) : (
                        <button onClick={() => onChangeRole(user.id, "CHATTER")}>Demote</button>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-profile">
          <div className={`profile-avatar ${profilePicture ? "has-image" : ""}`}>
            {profilePicture ? <img src={profilePicture} alt="" /> : <span>{currentUser.username.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="sidebar-profile-copy">
            <strong>{currentUser.username}</strong>
            <span className="section-label">{statusMessage}</span>
            {bio ? <span className="section-label">{bio}</span> : null}
            <span className="section-label">Status: {onlineStatus}</span>
          </div>
          <RoleBadge role={currentUser.role} />
        </div>
        <button onClick={onLogout}>Log out</button>
      </div>
        </>
      )}
    </aside>
  );
}
