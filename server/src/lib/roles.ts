export const ROLE = {
  CHATTER: "CHATTER",
  MODERATOR: "MODERATOR",
  OWNER: "OWNER"
} as const;

export const THEME = {
  DARK: "DARK",
  LIGHT: "LIGHT"
} as const;

export const MESSAGE_SOURCE = {
  PUBLIC: "PUBLIC",
  PRIVATE: "PRIVATE",
  ROOM: "ROOM"
} as const;

export const FLAG_STATUS = {
  PENDING: "PENDING",
  REVIEWED: "REVIEWED",
  DISMISSED: "DISMISSED"
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];
export type ThemePreference = (typeof THEME)[keyof typeof THEME];
