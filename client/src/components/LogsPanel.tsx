import { useState } from "react";

type LogsPayload = {
  moderationLogs: Array<{
    id: string;
    action: string;
    details: string;
    createdAt: string;
    actor?: { username: string } | null;
  }>;
  publicMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: { username: string; role: string };
  }>;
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

export function LogsPanel({
  visible,
  logs,
  search,
  source,
  onSearchChange,
  onSourceChange,
  onDeletePublic,
  onDeletePrivate
}: {
  visible: boolean;
  logs: LogsPayload | null;
  search: string;
  source: string;
  onSearchChange: (value: string) => void;
  onSourceChange: (value: string) => void;
  onDeletePublic: (id: string) => Promise<void>;
  onDeletePrivate: (id: string) => Promise<void>;
}) {
  const [openPublicId, setOpenPublicId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState({
    moderation: false,
    public: false,
    private: false,
    rooms: false
  });

  function toggleSection(section: "moderation" | "public" | "private" | "rooms") {
    setOpenSections((current) => ({
      ...current,
      [section]: !current[section]
    }));
  }

  if (!visible) {
    return null;
  }

  return (
    <section className="logs-panel">
      <div className="logs-head">
        <h2>Logs</h2>
        <div className="logs-controls">
          <input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search logs" />
          <select value={source} onChange={(event) => onSourceChange(event.target.value)}>
            <option value="all">All</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </div>
      </div>

      <div className="logs-columns">
        <section className="log-column">
          <button className="log-section-toggle" onClick={() => toggleSection("moderation")}>
            <span>Moderation actions</span>
            <span>{openSections.moderation ? "Hide" : "Show"}</span>
          </button>
          {openSections.moderation
            ? logs?.moderationLogs.map((item) => (
                <div key={item.id} className="log-item">
                  <strong>{item.action}</strong>
                  <time>{new Date(item.createdAt).toLocaleString()}</time>
                  <p>{item.details}</p>
                </div>
              )) ?? <p>No moderation logs loaded.</p>
            : null}
        </section>

        <section className="log-column">
          <button className="log-section-toggle" onClick={() => toggleSection("public")}>
            <span>Public archive</span>
            <span>{openSections.public ? "Hide" : "Show"}</span>
          </button>
          {openSections.public
            ? logs?.publicMessages.map((item) => (
                <details
                  key={item.id}
                  className="log-item compact-log-item"
                  open={openPublicId === item.id}
                  onToggle={(event) => {
                    const isOpen = (event.currentTarget as HTMLDetailsElement).open;
                    setOpenPublicId(isOpen ? item.id : null);
                  }}
                >
                  <summary className="compact-log-summary">
                    <div className="compact-log-meta">
                      <strong>{item.author.username}</strong>
                      <time>{new Date(item.createdAt).toLocaleString()}</time>
                    </div>
                    <span className="compact-log-preview">{item.content}</span>
                  </summary>
                  <div className="compact-log-body">
                    <p>{item.content}</p>
                    <button onClick={() => void onDeletePublic(item.id)}>Delete public message</button>
                  </div>
                </details>
              )) ?? <p>No public messages loaded.</p>
            : null}
        </section>

        <section className="log-column">
          <button className="log-section-toggle" onClick={() => toggleSection("private")}>
            <span>Private archive</span>
            <span>{openSections.private ? "Hide" : "Show"}</span>
          </button>
          {openSections.private
            ? logs?.privateMessages.map((item) => (
                <div key={item.id} className="log-item">
                  <strong>
                    {item.sender.username} to {item.recipient.username}
                  </strong>
                  <time>{new Date(item.createdAt).toLocaleString()}</time>
                  <p>{item.content}</p>
                  <button onClick={() => void onDeletePrivate(item.id)}>Delete private message</button>
                </div>
              )) ?? <p>No private messages loaded.</p>
            : null}
        </section>

        <section className="log-column">
          <button className="log-section-toggle" onClick={() => toggleSection("rooms")}>
            <span>Private room archive</span>
            <span>{openSections.rooms ? "Hide" : "Show"}</span>
          </button>
          {openSections.rooms
            ? logs?.roomMessages.map((item) => (
                <div key={item.id} className="log-item">
                  <strong>
                    {item.author.username} in {item.room.name}
                  </strong>
                  <time>{new Date(item.createdAt).toLocaleString()}</time>
                  <p>{item.content}</p>
                  <span className="section-label">Code: {item.room.inviteCode}</span>
                </div>
              )) ?? <p>No room messages loaded.</p>
            : null}
        </section>
      </div>
    </section>
  );
}
