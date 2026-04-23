import { useEffect, useMemo, useState } from "react";
import type { User } from "../context/AuthContext";
import { categoryDefinitions, defaultLocalSettings, type CategoryId, type LocalSettings } from "../lib/settings";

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

export function SettingsPanel({
  isOpen,
  theme,
  user,
  history,
  accentColor,
  settings,
  onThemeToggle,
  onAccentChange,
  onSettingChange,
  onUpdateUsername,
  onOpenLogs,
  onSummarizeChat,
  onClose
}: {
  isOpen: boolean;
  theme: "DARK" | "LIGHT";
  user: User;
  history: HistoryPayload | null;
  accentColor: string;
  settings: LocalSettings;
  onThemeToggle: () => void;
  onAccentChange: (value: string) => void;
  onSettingChange: <K extends keyof LocalSettings>(key: K, value: LocalSettings[K]) => void;
  onUpdateUsername: (username: string) => Promise<void>;
  onOpenLogs: () => void;
  onSummarizeChat: () => Promise<string>;
  onClose: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("account");
  const [search, setSearch] = useState("");
  const [usernameDraft, setUsernameDraft] = useState(user.username);
  const [summary, setSummary] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [accountMessage, setAccountMessage] = useState("");
  const [publicHistoryOpen, setPublicHistoryOpen] = useState(false);
  const [privateHistoryOpen, setPrivateHistoryOpen] = useState(false);
  const [roomHistoryOpen, setRoomHistoryOpen] = useState(false);

  const categories = useMemo(
    () => categoryDefinitions.filter((category) => !("modOnly" in category) || user.role !== "CHATTER"),
    [user.role]
  );

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return categories;
    }
    return categories.filter((category) => category.label.toLowerCase().includes(query));
  }, [categories, search]);

  useEffect(() => {
    setUsernameDraft(user.username);
  }, [user.username]);

  useEffect(() => {
    if (!visibleCategories.some((category) => category.id === selectedCategory) && visibleCategories[0]) {
      setSelectedCategory(visibleCategories[0].id);
    }
  }, [selectedCategory, visibleCategories]);

  const searchedMessages = useMemo(() => {
    const query = settings.pastMessageSearch.trim().toLowerCase();
    if (!query || !history) {
      return [];
    }

    return [
      ...history.publicMessages
        .filter((message) => message.content.toLowerCase().includes(query))
        .map((message) => ({ ...message, scope: "Public" })),
      ...history.privateMessages
        .filter((message) => message.content.toLowerCase().includes(query))
        .map((message) => ({
          id: message.id,
          content: `${message.sender.username} to ${message.recipient.username}: ${message.content}`,
          createdAt: message.createdAt,
          scope: "Private"
        })),
      ...history.roomMessages
        .filter((message) => message.content.toLowerCase().includes(query) || message.room.name.toLowerCase().includes(query))
        .map((message) => ({
          id: message.id,
          content: `${message.room.name}: ${message.content}`,
          createdAt: message.createdAt,
          scope: "Room"
        }))
    ];
  }, [history, settings.pastMessageSearch]);

  if (!isOpen) {
    return null;
  }

  async function handleSaveUsername() {
    await onUpdateUsername(usernameDraft);
    setAccountMessage("Username updated.");
  }

  async function handleSummarize() {
    setLoadingSummary(true);
    const result = await onSummarizeChat();
    setSummary(result);
    setLoadingSummary(false);
  }

  function resetDefaults() {
    (Object.entries(defaultLocalSettings) as Array<[keyof LocalSettings, LocalSettings[keyof LocalSettings]]>).forEach(
      ([key, value]) => onSettingChange(key, value)
    );
    onAccentChange(defaultLocalSettings.accentColor);
    if (theme === "LIGHT") {
      onThemeToggle();
    }
  }

  return (
    <div className="overlay">
      <div className="settings-shell modal">
        <div className="modal-head">
          <h2>Settings</h2>
          <div className="settings-head-actions">
            <input
              className="settings-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search settings"
            />
            <button className="secondary-button" onClick={resetDefaults}>
              Reset to default
            </button>
            <button onClick={onClose}>Close</button>
          </div>
        </div>

        <div className="settings-layout">
          <aside className="settings-sidebar">
            {visibleCategories.map((category) => (
              <button
                key={category.id}
                className={selectedCategory === category.id ? "settings-nav-item active" : "settings-nav-item"}
                onClick={() => setSelectedCategory(category.id)}
              >
                <span>{category.icon}</span>
                <span>{category.label}</span>
              </button>
            ))}
          </aside>

          <section className="settings-main">
            {selectedCategory === "account" ? (
              <div className="settings-section-stack">
                <section className="settings-card">
                  <h3>My Account</h3>
                  <p className="section-label">Username syncs to your ProjectChat account. Profile details below stay on this device for now.</p>
                  <label>
                    Change username
                    <input value={usernameDraft} onChange={(event) => setUsernameDraft(event.target.value)} />
                  </label>
                  <button onClick={() => void handleSaveUsername()}>Save username</button>
                  {accountMessage ? <p className="section-label">{accountMessage}</p> : null}
                </section>

                <section className="settings-card">
                  <label>
                    Change profile picture
                    <input
                      value={settings.profilePicture}
                      onChange={(event) => onSettingChange("profilePicture", event.target.value)}
                      placeholder="Image URL saved on this device"
                    />
                  </label>
                  <label>
                    Bio
                    <textarea value={settings.bio} onChange={(event) => onSettingChange("bio", event.target.value)} />
                  </label>
                  <label>
                    Status message
                    <input
                      value={settings.statusMessage}
                      onChange={(event) => onSettingChange("statusMessage", event.target.value)}
                    />
                  </label>
                  <label>
                    Online status
                    <select
                      value={settings.onlineStatus}
                      onChange={(event) =>
                        onSettingChange("onlineStatus", event.target.value as LocalSettings["onlineStatus"])
                      }
                    >
                      <option value="online">Online</option>
                      <option value="idle">Idle</option>
                      <option value="invisible">Invisible</option>
                    </select>
                  </label>
                </section>
              </div>
            ) : null}

            {selectedCategory === "appearance" ? (
              <div className="settings-section-stack">
                <section className="settings-card">
                  <h3>Appearance</h3>
                  <p className="section-label">These changes apply instantly so you can preview them while the panel is open.</p>
                  <button onClick={onThemeToggle}>Switch to {theme === "DARK" ? "Light" : "Dark"} mode</button>
                  <label>
                    Accent color
                    <div className="color-row">
                      <input type="color" value={accentColor} onChange={(event) => onAccentChange(event.target.value)} />
                      <span>{accentColor}</span>
                    </div>
                  </label>
                  <label>
                    UI density
                    <select
                      value={settings.density}
                      onChange={(event) => onSettingChange("density", event.target.value as LocalSettings["density"])}
                    >
                      <option value="compact">Compact</option>
                      <option value="cozy">Cozy</option>
                    </select>
                  </label>
                  <label>
                    Font size: {settings.fontSize}px
                    <input
                      type="range"
                      min="13"
                      max="20"
                      value={settings.fontSize}
                      onChange={(event) => onSettingChange("fontSize", Number(event.target.value))}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Toggle animations</span>
                    <input
                      type="checkbox"
                      checked={settings.animationsEnabled}
                      onChange={(event) => onSettingChange("animationsEnabled", event.target.checked)}
                    />
                  </label>
                </section>

                <section className="settings-card">
                  <h3>Themes Marketplace</h3>
                  <p className="section-label">Presets change the overall mood while keeping your accent color.</p>
                  <div className="preset-grid">
                    {(["neon", "glass", "retro"] as const).map((preset) => (
                      <button
                        key={preset}
                        className={settings.activeThemePreset === preset ? "preset-button active" : "preset-button"}
                        onClick={() => onSettingChange("activeThemePreset", preset)}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            ) : null}

            {selectedCategory === "privacy" ? (
              <section className="settings-card">
                <h3>Privacy & Safety</h3>
                <p className="section-label">Blocking and local privacy preferences apply on this device immediately.</p>
                <label>
                  Who can DM you
                  <select
                    value={settings.dmPermission}
                    onChange={(event) => onSettingChange("dmPermission", event.target.value as LocalSettings["dmPermission"])}
                  >
                    <option value="everyone">Everyone</option>
                    <option value="friends">Friends</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </label>
                <label>
                  Blocked users list
                  <textarea
                    value={settings.blockedUsers.join("\n")}
                    onChange={(event) =>
                      onSettingChange(
                        "blockedUsers",
                        event.target.value
                          .split("\n")
                          .map((value) => value.trim())
                          .filter(Boolean)
                      )
                    }
                    placeholder="One username per line"
                  />
                </label>
                <label className="toggle-row">
                  <span>Message read receipts</span>
                  <input
                    type="checkbox"
                    checked={settings.readReceipts}
                    onChange={(event) => onSettingChange("readReceipts", event.target.checked)}
                  />
                </label>
                <div className="settings-note">
                  <strong>Data usage info</strong>
                  <p>We do not sell your data. We store account and message data only to run ProjectChat.</p>
                </div>
                <div className="settings-note">
                  <strong>Read receipts</strong>
                  <p>Read receipts are a visual preference for now and are not synced across devices yet.</p>
                </div>
              </section>
            ) : null}

            {selectedCategory === "notifications" ? (
              <section className="settings-card">
                <h3>Notifications</h3>
                <p className="section-label">Message sounds work for public chat and the current DM. Muting specific chats mutes the currently open DM.</p>
                <label className="toggle-row">
                  <span>Message sounds</span>
                  <input
                    type="checkbox"
                    checked={settings.messageSounds}
                    onChange={(event) => onSettingChange("messageSounds", event.target.checked)}
                  />
                </label>
                <label className="toggle-row">
                  <span>Mentions only</span>
                  <input
                    type="checkbox"
                    checked={settings.mentionsOnly}
                    onChange={(event) => onSettingChange("mentionsOnly", event.target.checked)}
                  />
                </label>
                <label className="toggle-row">
                  <span>Mute specific chats</span>
                  <input
                    type="checkbox"
                    checked={settings.muteSpecificChats}
                    onChange={(event) => onSettingChange("muteSpecificChats", event.target.checked)}
                  />
                </label>
                <label>
                  Volume: {settings.notificationVolume}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={settings.notificationVolume}
                    onChange={(event) => onSettingChange("notificationVolume", Number(event.target.value))}
                  />
                </label>
                <label className="toggle-row">
                  <span>Do Not Disturb</span>
                  <input
                    type="checkbox"
                    checked={settings.doNotDisturb}
                    onChange={(event) => onSettingChange("doNotDisturb", event.target.checked)}
                  />
                </label>
              </section>
            ) : null}

            {selectedCategory === "chat" ? (
              <div className="settings-section-stack">
                <section className="settings-card">
                  <h3>Personal Chat History</h3>
                  <p className="section-label">Your Messages</p>
                  <div className="history-grid">
                    <section className="history-column">
                      <button className="history-toggle" onClick={() => setPublicHistoryOpen((current) => !current)}>
                        <span>Public messages</span>
                        <span>{publicHistoryOpen ? "Hide" : "Show"} ({history?.publicMessages.length ?? 0})</span>
                      </button>
                      {publicHistoryOpen
                        ? history?.publicMessages.map((message) => (
                            <div key={message.id} className="history-item">
                              <time>{new Date(message.createdAt).toLocaleString()}</time>
                              <p>{message.content}</p>
                            </div>
                          ))
                        : null}
                    </section>
                    <section className="history-column">
                      <button className="history-toggle" onClick={() => setPrivateHistoryOpen((current) => !current)}>
                        <span>Private messages</span>
                        <span>{privateHistoryOpen ? "Hide" : "Show"} ({history?.privateMessages.length ?? 0})</span>
                      </button>
                      {privateHistoryOpen
                        ? history?.privateMessages.map((message) => (
                            <div key={message.id} className="history-item">
                              <time>{new Date(message.createdAt).toLocaleString()}</time>
                              <p>{message.sender.username} to {message.recipient.username}: {message.content}</p>
                            </div>
                          ))
                        : null}
                    </section>
                    <section className="history-column">
                      <button className="history-toggle" onClick={() => setRoomHistoryOpen((current) => !current)}>
                        <span>Room messages</span>
                        <span>{roomHistoryOpen ? "Hide" : "Show"} ({history?.roomMessages.length ?? 0})</span>
                      </button>
                      {roomHistoryOpen
                        ? history?.roomMessages.map((message) => (
                            <div key={message.id} className="history-item">
                              <time>{new Date(message.createdAt).toLocaleString()}</time>
                              <p>{message.room.name}: {message.content}</p>
                            </div>
                          ))
                        : null}
                    </section>
                  </div>
                </section>

                <section className="settings-card">
                  <h3>Search past messages</h3>
                  <input
                    value={settings.pastMessageSearch}
                    onChange={(event) => onSettingChange("pastMessageSearch", event.target.value)}
                    placeholder="Search your own past messages"
                  />
                  <div className="search-results">
                    {searchedMessages.map((message) => (
                      <div key={`${message.scope}-${message.id}`} className="history-item">
                        <strong>{message.scope}</strong>
                        <time>{new Date(message.createdAt).toLocaleString()}</time>
                        <p>{message.content}</p>
                      </div>
                    ))}
                    {!searchedMessages.length && settings.pastMessageSearch ? (
                      <p className="section-label">No matching messages found.</p>
                    ) : null}
                  </div>
                </section>
              </div>
            ) : null}

            {selectedCategory === "ai" ? (
              <section className="settings-card">
                <h3>Smart Chat Tools</h3>
                <p className="section-label">Auto-correct affects outgoing messages. The profanity filter and mention highlight affect what you see locally.</p>
                <label className="toggle-row">
                  <span>Auto-correct</span>
                  <input
                    type="checkbox"
                    checked={settings.autoCorrect}
                    onChange={(event) => onSettingChange("autoCorrect", event.target.checked)}
                  />
                </label>
                <label className="toggle-row">
                  <span>Profanity filter</span>
                  <input
                    type="checkbox"
                    checked={settings.profanityFilter}
                    onChange={(event) => onSettingChange("profanityFilter", event.target.checked)}
                  />
                </label>
                <label className="toggle-row">
                  <span>Highlight mentions (@you)</span>
                  <input
                    type="checkbox"
                    checked={settings.highlightMentions}
                    onChange={(event) => onSettingChange("highlightMentions", event.target.checked)}
                  />
                </label>
                <button onClick={() => void handleSummarize()} disabled={loadingSummary}>
                  {loadingSummary ? "Summarizing..." : "Summarize chat"}
                </button>
                <div className="helper-reply">{summary || "No summary yet."}</div>
              </section>
            ) : null}

            {selectedCategory === "moderation" && user.role !== "CHATTER" ? (
              <section className="settings-card">
                <h3>Moderation</h3>
                <button onClick={onOpenLogs}>Access logs panel</button>
                <p>View deleted messages, flagged content, and moderation actions.</p>
                <label>
                  Chat filter strictness
                  <select
                    value={settings.strictness}
                    onChange={(event) => onSettingChange("strictness", event.target.value as LocalSettings["strictness"])}
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="balanced">Balanced</option>
                    <option value="strict">Strict</option>
                  </select>
                </label>
              </section>
            ) : null}

            {selectedCategory === "advanced" ? (
              <section className="settings-card">
                <h3>Performance Mode</h3>
                <label className="toggle-row">
                  <span>Low-end device mode</span>
                  <input
                    type="checkbox"
                    checked={settings.lowEndMode}
                    onChange={(event) => onSettingChange("lowEndMode", event.target.checked)}
                  />
                </label>
                <p>Disables extra motion and reduces heavier visual effects on this device.</p>
                <div className="settings-note">
                  <strong>What changes right away</strong>
                  <p>Low-end mode turns off animations and removes blur-heavy effects as soon as you toggle it.</p>
                </div>
              </section>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
