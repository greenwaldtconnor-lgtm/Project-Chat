export type LocalSettings = {
  accentColor: string;
  density: "compact" | "cozy";
  fontSize: number;
  animationsEnabled: boolean;
  profilePicture: string;
  bio: string;
  statusMessage: string;
  onlineStatus: "online" | "idle" | "invisible";
  dmPermission: "everyone" | "friends" | "nobody";
  blockedUsers: string[];
  readReceipts: boolean;
  autoCorrect: boolean;
  profanityFilter: boolean;
  highlightMentions: boolean;
  pastMessageSearch: string;
  messageSounds: boolean;
  mentionsOnly: boolean;
  muteSpecificChats: boolean;
  notificationVolume: number;
  doNotDisturb: boolean;
  activeThemePreset: "neon" | "glass" | "retro";
  lowEndMode: boolean;
  strictness: "relaxed" | "balanced" | "strict";
};

export const defaultLocalSettings: LocalSettings = {
  accentColor: "#77d0c6",
  density: "cozy",
  fontSize: 16,
  animationsEnabled: true,
  profilePicture: "",
  bio: "",
  statusMessage: "Ready to chat",
  onlineStatus: "online",
  dmPermission: "everyone",
  blockedUsers: [],
  readReceipts: false,
  autoCorrect: true,
  profanityFilter: false,
  highlightMentions: true,
  pastMessageSearch: "",
  messageSounds: true,
  mentionsOnly: false,
  muteSpecificChats: false,
  notificationVolume: 60,
  doNotDisturb: false,
  activeThemePreset: "glass",
  lowEndMode: false,
  strictness: "balanced"
};

export type SettingsCategory = {
  id: "account" | "appearance" | "privacy" | "notifications" | "chat" | "ai" | "moderation" | "advanced";
  label: string;
  icon: string;
  modOnly?: boolean;
};

export const categoryDefinitions = [
  { id: "account", label: "My Account", icon: "Account" },
  { id: "appearance", label: "Appearance", icon: "Theme" },
  { id: "privacy", label: "Privacy", icon: "Lock" },
  { id: "notifications", label: "Notifications", icon: "Bell" },
  { id: "chat", label: "Chat", icon: "History" },
  { id: "ai", label: "AI Tools", icon: "AI" },
  { id: "moderation", label: "Moderation", icon: "Mod", modOnly: true },
  { id: "advanced", label: "Advanced", icon: "Perf" }
] as const satisfies readonly SettingsCategory[];

export type CategoryId = (typeof categoryDefinitions)[number]["id"];

const autocorrectMap: Array<[RegExp, string]> = [
  [/\bu\b/gi, "you"],
  [/\bur\b/gi, "your"],
  [/\bim\b/gi, "I'm"],
  [/\bdont\b/gi, "don't"],
  [/\bcant\b/gi, "can't"],
  [/\bwont\b/gi, "won't"],
  [/\bteh\b/gi, "the"],
  [/\btheres\b/gi, "there's"]
];

const profanityPatterns = ["fuck", "shit", "bitch", "slur", "idiot", "loser"];

export function applyAutocorrect(input: string) {
  return autocorrectMap.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), input);
}

export function maskProfanity(input: string, strictness: LocalSettings["strictness"]) {
  const slice = strictness === "relaxed" ? 3 : strictness === "balanced" ? 5 : profanityPatterns.length;
  return profanityPatterns.slice(0, slice).reduce((text, word) => {
    const regex = new RegExp(word, "gi");
    return text.replace(regex, `${word[0]}${"*".repeat(Math.max(word.length - 1, 2))}`);
  }, input);
}
