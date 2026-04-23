import { useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { apiFetch, SOCKET_BASE_URL } from "./api/client";
import { AuthProvider, useAuth, type User } from "./context/AuthContext";
import { AuthScreen } from "./components/AuthScreen";
import { LoadingScreen } from "./components/LoadingScreen";
import { UserSidebar } from "./components/UserSidebar";
import { MessageList } from "./components/MessageList";
import { ChatComposer } from "./components/ChatComposer";
import { SettingsPanel } from "./components/SettingsPanel";
import { AdminPanel } from "./components/AdminPanel";
import { LogsPanel } from "./components/LogsPanel";
import { FlaggedPanel } from "./components/FlaggedPanel";
import { AiHelperWidget } from "./components/AiHelperWidget";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { applyAutocorrect, defaultLocalSettings, type LocalSettings, maskProfanity } from "./lib/settings";

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M10.5 2.8H13.5L14.2 5.1C14.71 5.28 15.2 5.48 15.67 5.76L17.9 4.96L20.04 7.1L19.24 9.33C19.52 9.8 19.72 10.29 19.9 10.8L22.2 11.5V14.5L19.9 15.2C19.72 15.71 19.52 16.2 19.24 16.67L20.04 18.9L17.9 21.04L15.67 20.24C15.2 20.52 14.71 20.72 14.2 20.9L13.5 23.2H10.5L9.8 20.9C9.29 20.72 8.8 20.52 8.33 20.24L6.1 21.04L3.96 18.9L4.76 16.67C4.48 16.2 4.28 15.71 4.1 15.2L1.8 14.5V11.5L4.1 10.8C4.28 10.29 4.48 9.8 4.76 9.33L3.96 7.1L6.1 4.96L8.33 5.76C8.8 5.48 9.29 5.28 9.8 5.1L10.5 2.8Z M12 9.9C10.29 9.9 8.9 11.29 8.9 13C8.9 14.71 10.29 16.1 12 16.1C13.71 16.1 15.1 14.71 15.1 13C15.1 11.29 13.71 9.9 12 9.9Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ScrollIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 4.5H15.5C17.99 4.5 20 6.51 20 9V15.5C20 18.54 17.54 21 14.5 21H8.5C6.57 21 5 19.43 5 17.5C5 15.57 6.57 14 8.5 14H16.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 4.5C5.34 4.5 4 5.84 4 7.5V17.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M8.25 8H15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.25 11.25H13.75" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 12H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 17H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PanelToggleIcon({ collapsed }: { collapsed: boolean }) {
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

function AdminIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5L19 7.2V12C19 16.43 16.18 20.34 12 21.5C7.82 20.34 5 16.43 5 12V7.2L12 3.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.2 11.9L11.1 13.8L14.8 10.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type PublicMessage = {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  author: User;
};

type PrivateMessage = {
  id: string;
  content: string;
  createdAt: string;
  deletedAt?: string | null;
  sender: User;
  recipient: User;
};

type RoomSummary = {
  id: string;
  name: string;
  inviteCode: string;
  imageUrl?: string | null;
  createdAt: string;
  ownerId: string;
  owner: User;
  memberCount: number;
  joined: boolean;
};

type RoomMessage = {
  id: string;
  content: string;
  imageUrl?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  author: User;
  room: {
    id: string;
    name: string;
    inviteCode: string;
    imageUrl?: string | null;
  };
};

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

function playNotificationTone({
  baseFrequency,
  accentFrequency,
  volume,
  waveform = "sine"
}: {
  baseFrequency: number;
  accentFrequency: number;
  volume: number;
  waveform?: OscillatorType;
}) {
  const context = new AudioContext();
  const now = context.currentTime;
  const masterGain = context.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(Math.max(volume / 520, 0.0001), now + 0.02);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  masterGain.connect(context.destination);

  const primary = context.createOscillator();
  primary.type = waveform;
  primary.frequency.setValueAtTime(baseFrequency, now);
  primary.frequency.exponentialRampToValueAtTime(accentFrequency, now + 0.08);
  primary.connect(masterGain);

  const shimmer = context.createOscillator();
  shimmer.type = "triangle";
  shimmer.frequency.setValueAtTime(baseFrequency * 1.5, now);
  shimmer.frequency.exponentialRampToValueAtTime(accentFrequency * 1.15, now + 0.08);

  const shimmerGain = context.createGain();
  shimmerGain.gain.setValueAtTime(Math.max(volume / 1800, 0.0001), now);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  shimmer.connect(shimmerGain);
  shimmerGain.connect(context.destination);

  primary.start(now);
  shimmer.start(now + 0.015);
  primary.stop(now + 0.22);
  shimmer.stop(now + 0.16);

  window.setTimeout(() => {
    void context.close();
  }, 260);
}

function ProjectChatApp() {
  const { user, token, loading, logout, updateUser } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [booting, setBooting] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [publicMessages, setPublicMessages] = useState<PublicMessage[]>([]);
  const [privateMessages, setPrivateMessages] = useState<Record<string, PrivateMessage[]>>({});
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomMessages, setRoomMessages] = useState<Record<string, RoomMessage[]>>({});
  const [activeDmUserId, setActiveDmUserId] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPayload | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage<boolean>("projectchat-sidebar-collapsed", false);
  const [settings, setSettings] = useLocalStorage<LocalSettings>("projectchat-local-settings", defaultLocalSettings);
  const [accentColor, setAccentColor] = useLocalStorage<string>("projectchat-accent", defaultLocalSettings.accentColor);
  const [logs, setLogs] = useState<LogsPayload | null>(null);
  const [flaggedMessages, setFlaggedMessages] = useState<FlaggedItem[]>([]);
  const [logSearch, setLogSearch] = useState("");
  const [logSource, setLogSource] = useState("all");
  const [error, setError] = useState("");
  const lastPublicCountRef = useRef(0);
  const lastPrivateCountRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!user || !token) {
      return;
    }

    void Promise.all([
      apiFetch<{ users: User[] }>("/users", { token }).then((data) => setUsers(data.users)),
      apiFetch<{ messages: PublicMessage[] }>("/messages/public", { token }).then((data) => setPublicMessages(data.messages)),
      apiFetch<HistoryPayload>("/users/me/history", { token }).then(setHistory),
      apiFetch<{ rooms: RoomSummary[] }>("/rooms", { token }).then((data) => setRooms(data.rooms))
    ]).catch((requestError) => {
      setError(requestError instanceof Error ? requestError.message : "Failed to load app data.");
    });
  }, [token, user]);

  useEffect(() => {
    if (!user || !token) {
      return;
    }

    const socket = io(SOCKET_BASE_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on("presence:update", (ids: string[]) => setOnlineUserIds(ids));
    socket.on("message:public", (message: PublicMessage) => {
      setPublicMessages((current) => [...current, message]);
      if (message.author.id === user.id) {
        setHistory((current) =>
          current
            ? {
                ...current,
                publicMessages: [...current.publicMessages, { id: message.id, content: message.content, createdAt: message.createdAt }]
              }
            : current
        );
      }
    });
    socket.on("message:private", (message: PrivateMessage) => {
      const otherUserId = message.sender.id === user.id ? message.recipient.id : message.sender.id;
      setPrivateMessages((current) => ({
        ...current,
        [otherUserId]: [...(current[otherUserId] ?? []), message]
      }));
      if (message.sender.id === user.id || message.recipient.id === user.id) {
        setHistory((current) =>
          current
            ? {
                ...current,
                privateMessages: [
                  ...current.privateMessages,
                  {
                    id: message.id,
                    content: message.content,
                    createdAt: message.createdAt,
                    sender: { username: message.sender.username },
                    recipient: { username: message.recipient.username }
                  }
                ]
              }
            : current
        );
      }
    });
    socket.on("message:room", (message: RoomMessage) => {
      setRoomMessages((current) => ({
        ...current,
        [message.room.id]: [...(current[message.room.id] ?? []), message]
      }));
      setRooms((current) => {
        const next = current.filter((room) => room.id !== message.room.id);
        const existing = current.find((room) => room.id === message.room.id);
        if (!existing) {
          return current;
        }
        return [{ ...existing }, ...next];
      });
      if (message.author.id === user.id) {
        setHistory((current) =>
          current
            ? {
                ...current,
                roomMessages: [
                  ...current.roomMessages,
                  {
                    id: message.id,
                    content: message.content,
                    createdAt: message.createdAt,
                    room: { name: message.room.name, inviteCode: message.room.inviteCode }
                  }
                ]
              }
            : current
        );
      }
    });
    socket.on("message:error", (payload: { error: string }) => setError(payload.error));
    socket.on("flagged:new", () => {
      if (user.role !== "CHATTER") {
        void loadFlagged();
      }
    });

    return () => {
      socketRef.current = null;
      socket.disconnect();
    };
  }, [token, user]);

  useEffect(() => {
    if (user?.role === "CHATTER" || !token) {
      return;
    }
    void loadLogs();
    void loadFlagged();
  }, [token, user?.role, logSearch, logSource]);

  useEffect(() => {
    if (user?.themePreference) {
      document.documentElement.dataset.theme = user.themePreference.toLowerCase();
    }
  }, [user?.themePreference]);

  useEffect(() => {
    document.documentElement.dataset.density = settings.density;
    document.documentElement.dataset.animations = settings.animationsEnabled && !settings.lowEndMode ? "on" : "off";
    document.documentElement.dataset.preset = settings.activeThemePreset;
    document.documentElement.style.setProperty("--font-scale", `${settings.fontSize / 16}`);
    document.documentElement.style.setProperty("--accent", accentColor);
    document.documentElement.style.setProperty("--accent-strong", accentColor);
  }, [accentColor, settings.activeThemePreset, settings.animationsEnabled, settings.density, settings.fontSize, settings.lowEndMode]);

  useEffect(() => {
    if (!user || !settings.messageSounds || settings.doNotDisturb) {
      lastPublicCountRef.current = publicMessages.length;
      return;
    }

    if (publicMessages.length <= lastPublicCountRef.current) {
      return;
    }

    const lastMessage = publicMessages[publicMessages.length - 1];
    const mentionMe = lastMessage.content.toLowerCase().includes(`@${user.username.toLowerCase()}`);
    if (settings.mentionsOnly && !mentionMe) {
      lastPublicCountRef.current = publicMessages.length;
      return;
    }

    playNotificationTone({
      baseFrequency: mentionMe ? 720 : 560,
      accentFrequency: mentionMe ? 980 : 760,
      volume: settings.notificationVolume,
      waveform: mentionMe ? "triangle" : "sine"
    });
    lastPublicCountRef.current = publicMessages.length;
  }, [publicMessages, settings.doNotDisturb, settings.mentionsOnly, settings.messageSounds, settings.notificationVolume, user]);

  function updateSetting<K extends keyof LocalSettings>(key: K, value: LocalSettings[K]) {
    setSettings((current) => ({
      ...current,
      [key]: value
    }));
  }

  async function loadDm(userId: string) {
    if (!token) {
      return;
    }

    const data = await apiFetch<{ messages: PrivateMessage[] }>(`/messages/private/${userId}`, { token });
    setPrivateMessages((current) => ({
      ...current,
      [userId]: data.messages
    }));
  }

  async function loadRoom(roomId: string) {
    if (!token) {
      return;
    }

    socketRef.current?.emit("room:join", { roomId });
    const data = await apiFetch<{ messages: RoomMessage[] }>(`/rooms/${roomId}/messages`, { token });
    setRoomMessages((current) => ({
      ...current,
      [roomId]: data.messages
    }));
  }

  async function loadLogs() {
    if (!token) {
      return;
    }
    const data = await apiFetch<LogsPayload>(`/mod/logs?search=${encodeURIComponent(logSearch)}&source=${logSource}`, { token });
    setLogs(data);
  }

  async function loadFlagged() {
    if (!token) {
      return;
    }
    const data = await apiFetch<{ flaggedMessages: FlaggedItem[] }>("/mod/flagged", { token });
    setFlaggedMessages(data.flaggedMessages);
  }

  async function handleSendPublic(content: string, imageUrl?: string) {
    const outgoing = settings.autoCorrect ? applyAutocorrect(content) : content;
    socketRef.current?.emit("message:public", { content: outgoing, imageUrl });
  }

  async function handleSendPrivate(content: string) {
    if (!activeDmUserId) {
      return;
    }

    const outgoing = settings.autoCorrect ? applyAutocorrect(content) : content;
    socketRef.current?.emit("message:private", { recipientId: activeDmUserId, content: outgoing });
  }

  async function handleSendRoom(content: string, imageUrl?: string) {
    if (!activeRoomId) {
      return;
    }

    const outgoing = settings.autoCorrect ? applyAutocorrect(content) : content;
    socketRef.current?.emit("message:room", { roomId: activeRoomId, content: outgoing, imageUrl });
  }

  async function handleCreateRoom(name: string, imageUrl?: string) {
    if (!token) {
      return;
    }

    const data = await apiFetch<{ room: RoomSummary }>("/rooms", {
      method: "POST",
      token,
      body: { name, imageUrl }
    });

    socketRef.current?.emit("room:join", { roomId: data.room.id });
    setRooms((current) => [data.room, ...current.filter((room) => room.id !== data.room.id)]);
    setRoomMessages((current) => ({ ...current, [data.room.id]: [] }));
    setActiveDmUserId(null);
    setActiveRoomId(data.room.id);
  }

  async function handleJoinRoom(code: string) {
    if (!token) {
      return;
    }

    const data = await apiFetch<{ room: RoomSummary }>("/rooms/join", {
      method: "POST",
      token,
      body: { code }
    });

    socketRef.current?.emit("room:join", { roomId: data.room.id });
    setRooms((current) => {
      const next = current.filter((room) => room.id !== data.room.id);
      return [data.room, ...next];
    });
    setActiveDmUserId(null);
    setActiveRoomId(data.room.id);
    await loadRoom(data.room.id);
  }

  async function handleChangeRole(userId: string, role: "CHATTER" | "MODERATOR") {
    if (!token) {
      return;
    }
    const data = await apiFetch<{ user: User }>(`/users/${userId}/role`, {
      method: "PATCH",
      token,
      body: { role }
    });
    setUsers((current) => current.map((userEntry) => (userEntry.id === data.user.id ? data.user : userEntry)));
    void loadLogs();
  }

  async function handleThemeToggle() {
    if (!token || !user) {
      return;
    }
    const nextTheme = user.themePreference === "DARK" ? "LIGHT" : "DARK";
    const data = await apiFetch<{ user: User }>("/users/me/settings", {
      method: "PATCH",
      token,
      body: { themePreference: nextTheme }
    });
    updateUser(data.user);
  }

  async function handleAskAi(prompt: string) {
    if (!token) {
      return "Missing token.";
    }
    const data = await apiFetch<{ reply: string }>("/mod/ai-helper", {
      method: "POST",
      token,
      body: { prompt }
    });
    return data.reply;
  }

  async function handleReviewFlag(id: string, status: "REVIEWED" | "DISMISSED") {
    if (!token) {
      return;
    }
    await apiFetch(`/mod/flagged/${id}/review`, {
      method: "POST",
      token,
      body: { status }
    });
    await loadFlagged();
  }

  async function handleDeletePublic(id: string) {
    if (!token) {
      return;
    }
    await apiFetch<{ message: PublicMessage }>(`/messages/public/${id}`, {
      method: "DELETE",
      token
    });
    setPublicMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, content: "[Message removed by moderation]" } : message))
    );
    await loadLogs();
  }

  async function handleDeletePrivate(id: string) {
    if (!token) {
      return;
    }
    await apiFetch<{ message: PrivateMessage }>(`/messages/private/${id}`, {
      method: "DELETE",
      token
    });
    setPrivateMessages((current) =>
      Object.fromEntries(
        Object.entries(current).map(([key, items]) => [
          key,
          items.map((item) => (item.id === id ? { ...item, content: "[Private message removed by moderation]" } : item))
        ])
      )
    );
    await loadLogs();
  }

  async function handleUpdateUsername(username: string) {
    if (!token) {
      return;
    }

    const data = await apiFetch<{ user: User }>("/users/me/profile", {
      method: "PATCH",
      token,
      body: { username }
    });

    updateUser(data.user);
    setUsers((current) => current.map((entry) => (entry.id === data.user.id ? data.user : entry)));
  }

  async function handleSummarizeChat() {
    const transcript =
      activeRoomId
        ? (roomMessages[activeRoomId] ?? []).slice(-25).map((message) => `${message.author.username} in ${message.room.name}: ${message.content}`)
        : activeDmUserId
          ? (privateMessages[activeDmUserId] ?? [])
              .slice(-25)
              .map((message) => `${message.sender.username} to ${message.recipient.username}: ${message.content}`)
          : publicMessages.slice(-25).map((message) => `${message.author.username}: ${message.content}`);

    return handleAskAi(`Summarize this chat briefly and call out anything important:\n${transcript.join("\n")}`);
  }

  async function handleDeleteRoom(roomId: string) {
    if (!token) {
      return;
    }

    await apiFetch<{ deletedRoomId: string }>(`/rooms/${roomId}`, {
      method: "DELETE",
      token
    });

    setRooms((current) => current.filter((room) => room.id !== roomId));
    setRoomMessages((current) => {
      const next = { ...current };
      delete next[roomId];
      return next;
    });

    if (activeRoomId === roomId) {
      setActiveRoomId(null);
    }
  }

  const blockedLookup = useMemo(() => new Set(settings.blockedUsers.map((name) => name.toLowerCase())), [settings.blockedUsers]);

  const visibleUsers = useMemo(() => users.filter((entry) => !blockedLookup.has(entry.username.toLowerCase())), [blockedLookup, users]);

  const visibleRooms = useMemo(() => rooms.filter((room) => room.joined), [rooms]);

  const displayedOnlineUserIds = useMemo(() => {
    if (!user) {
      return onlineUserIds;
    }

    if (settings.onlineStatus === "invisible") {
      return onlineUserIds.filter((id) => id !== user.id);
    }

    if (onlineUserIds.includes(user.id)) {
      return onlineUserIds;
    }

    return [...onlineUserIds, user.id];
  }, [onlineUserIds, settings.onlineStatus, user]);

  const filteredPublicMessages = useMemo(
    () =>
      publicMessages
        .filter((message) => !blockedLookup.has(message.author.username.toLowerCase()))
        .map((message) => ({
          ...message,
          content: settings.profanityFilter ? maskProfanity(message.content, settings.strictness) : message.content
        })),
    [blockedLookup, publicMessages, settings.profanityFilter, settings.strictness]
  );

  const filteredPrivateMessages = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(privateMessages).map(([key, items]) => [
          key,
          items
            .filter((item) => !blockedLookup.has(item.sender.username.toLowerCase()))
            .map((item) => ({
              ...item,
              content: settings.profanityFilter ? maskProfanity(item.content, settings.strictness) : item.content
            }))
        ])
      ),
    [blockedLookup, privateMessages, settings.profanityFilter, settings.strictness]
  );

  const filteredRoomMessages = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(roomMessages).map(([key, items]) => [
          key,
          items
            .filter((item) => !blockedLookup.has(item.author.username.toLowerCase()))
            .map((item) => ({
              ...item,
              content: settings.profanityFilter ? maskProfanity(item.content, settings.strictness) : item.content
            }))
        ])
      ),
    [blockedLookup, roomMessages, settings.profanityFilter, settings.strictness]
  );

  useEffect(() => {
    const dmMessages = activeDmUserId ? filteredPrivateMessages[activeDmUserId] ?? [] : [];

    if (!user || !settings.messageSounds || settings.doNotDisturb || settings.muteSpecificChats) {
      lastPrivateCountRef.current = dmMessages.length;
      return;
    }

    if (dmMessages.length <= lastPrivateCountRef.current) {
      return;
    }

    const lastMessage = dmMessages[dmMessages.length - 1];
    if (!("sender" in lastMessage) || lastMessage.sender.id === user.id) {
      lastPrivateCountRef.current = dmMessages.length;
      return;
    }

    playNotificationTone({
      baseFrequency: 610,
      accentFrequency: 820,
      volume: settings.notificationVolume,
      waveform: "triangle"
    });
    lastPrivateCountRef.current = dmMessages.length;
  }, [
    activeDmUserId,
    filteredPrivateMessages,
    settings.doNotDisturb,
    settings.messageSounds,
    settings.muteSpecificChats,
    settings.notificationVolume,
    user
  ]);

  const dmTarget = useMemo(() => visibleUsers.find((entry) => entry.id === activeDmUserId) ?? null, [activeDmUserId, visibleUsers]);
  const activeRoom = useMemo(() => visibleRooms.find((room) => room.id === activeRoomId) ?? null, [activeRoomId, visibleRooms]);
  const activeScope = activeRoomId ? "room" : activeDmUserId ? "private" : "public";
  const isMobileExperience = user?.isMobile ?? false;

  const activeMessages = useMemo(() => {
    if (activeRoomId) {
      return filteredRoomMessages[activeRoomId] ?? [];
    }
    if (activeDmUserId) {
      return filteredPrivateMessages[activeDmUserId] ?? [];
    }
    return filteredPublicMessages;
  }, [activeDmUserId, activeRoomId, filteredPrivateMessages, filteredPublicMessages, filteredRoomMessages]);

  if (booting || loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className={isMobileExperience ? "app-shell mobile-app" : `app-shell${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      {isMobileExperience && mobileSidebarOpen ? (
        <button className="mobile-sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileSidebarOpen(false)} />
      ) : null}
      <UserSidebar
        currentUser={user}
        users={visibleUsers}
        rooms={visibleRooms}
        onlineUserIds={displayedOnlineUserIds}
        activeDmUserId={activeDmUserId}
        activeRoomId={activeRoomId}
        profilePicture={settings.profilePicture}
        bio={settings.bio}
        statusMessage={settings.statusMessage}
        onlineStatus={settings.onlineStatus}
        dmPermission={settings.dmPermission}
        isMobile={isMobileExperience}
        mobileOpen={mobileSidebarOpen}
        collapsed={!isMobileExperience && sidebarCollapsed}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapsed={() => setSidebarCollapsed((current) => !current)}
        onSelectPublic={() => {
          setActiveDmUserId(null);
          setActiveRoomId(null);
          setMobileSidebarOpen(false);
        }}
        onSelectRoom={(roomId) => {
          setActiveDmUserId(null);
          setActiveRoomId(roomId);
          void loadRoom(roomId);
          setMobileSidebarOpen(false);
        }}
        onCreateRoom={(name, imageUrl) => void handleCreateRoom(name, imageUrl)}
        onJoinRoom={(code) => void handleJoinRoom(code)}
        onSelectDm={(userId) => {
          if (settings.dmPermission === "nobody") {
            return;
          }
          setActiveRoomId(null);
          setActiveDmUserId(userId);
          void loadDm(userId);
          setMobileSidebarOpen(false);
        }}
        onChangeRole={(userId, role) => void handleChangeRole(userId, role)}
        onLogout={logout}
      />

      <main className="chat-stage">
        <div className="top-controls">
          {!isMobileExperience ? (
            <button
              className="icon-button sidebar-toggle"
              onClick={() => setSidebarCollapsed((current) => !current)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <PanelToggleIcon collapsed={sidebarCollapsed} />
            </button>
          ) : null}
          {isMobileExperience ? (
            <button className="icon-button mobile-nav-toggle" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation" title="Menu">
              <MenuIcon />
            </button>
          ) : null}
          {user.role !== "CHATTER" ? (
            <button className="icon-button admin-toggle" onClick={() => setAdminOpen(true)} aria-label="Open admin panel" title="Admin">
              <AdminIcon />
            </button>
          ) : null}
          <AiHelperWidget visible={user.role !== "CHATTER"} onSubmit={handleAskAi} />
          {user.role !== "CHATTER" ? (
            <button className="icon-button logs-toggle" onClick={() => setLogsOpen((current) => !current)} aria-label="Open logs" title="Logs">
              <ScrollIcon />
            </button>
          ) : null}
          <button className="icon-button settings-toggle" onClick={() => setSettingsOpen(true)} aria-label="Open settings" title="Settings">
            <GearIcon />
          </button>
        </div>

        <header className="chat-header">
          <div>
            <h1>
              {activeRoom
                ? `${activeRoom.name} room`
                : activeDmUserId && dmTarget
                  ? `Private chat with ${dmTarget.username}`
                  : "Public chat"}
            </h1>
            <p>
              {activeRoom
                ? `Invite friends with code ${activeRoom.inviteCode}. ${activeRoom.memberCount} member${activeRoom.memberCount === 1 ? "" : "s"} inside.`
                : activeDmUserId
                  ? "Private messages are moderated and not end-to-end encrypted."
                  : "Realtime community conversation for friends and new users."}
            </p>
          </div>
          {activeRoom?.imageUrl ? <img className="room-header-image" src={activeRoom.imageUrl} alt={`${activeRoom.name} cover`} /> : null}
          {error ? <span className="error-banner">{error}</span> : null}
        </header>

        <MessageList
          scope={activeScope}
          messages={activeMessages}
          currentUserId={user.id}
          currentUsername={user.username}
          highlightMentions={settings.highlightMentions}
        />

        <ChatComposer
          placeholder={
            activeRoom
              ? `Message ${activeRoom.name}...`
              : activeDmUserId
                ? "Send a private message..."
                : "Message the room..."
          }
          onSend={activeRoomId ? handleSendRoom : activeDmUserId ? handleSendPrivate : handleSendPublic}
          allowImages={!activeDmUserId}
          imageLabel={activeRoom ? "Image URL for this room message" : "Image URL for public chat"}
          disabled={settings.dmPermission === "nobody" && Boolean(activeDmUserId)}
        />

        {user.role !== "CHATTER" && logsOpen ? (
          <div className="moderation-overlay">
            <LogsPanel
              visible={true}
              logs={logs}
              search={logSearch}
              source={logSource}
              onSearchChange={setLogSearch}
              onSourceChange={setLogSource}
              onDeletePublic={handleDeletePublic}
              onDeletePrivate={handleDeletePrivate}
            />
            <FlaggedPanel visible={true} items={flaggedMessages} onReview={handleReviewFlag} />
          </div>
        ) : null}
      </main>

      <SettingsPanel
        isOpen={settingsOpen}
        theme={user.themePreference}
        user={user}
        history={history}
        accentColor={accentColor}
        settings={settings}
        onThemeToggle={() => void handleThemeToggle()}
        onAccentChange={setAccentColor}
        onSettingChange={updateSetting}
        onUpdateUsername={handleUpdateUsername}
        onOpenLogs={() => {
          setLogsOpen(true);
          setSettingsOpen(false);
        }}
        onSummarizeChat={handleSummarizeChat}
        onClose={() => setSettingsOpen(false)}
      />
      {user.role !== "CHATTER" ? (
        <AdminPanel
          isOpen={adminOpen}
          user={user}
          token={token}
          users={users}
          logs={logs}
          flaggedMessages={flaggedMessages}
          logSearch={logSearch}
          logSource={logSource}
          onSearchLogs={setLogSearch}
          onSourceChange={setLogSource}
          onChangeRole={handleChangeRole}
          onDeleteRoom={handleDeleteRoom}
          onDeletePublic={handleDeletePublic}
          onDeletePrivate={handleDeletePrivate}
          onReviewFlag={handleReviewFlag}
          onClose={() => setAdminOpen(false)}
        />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProjectChatApp />
    </AuthProvider>
  );
}
