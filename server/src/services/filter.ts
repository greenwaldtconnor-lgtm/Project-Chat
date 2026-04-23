export type FilterResult = {
  original: string;
  normalized: string;
  compacted: string;
  matched: boolean;
  matchedRule?: string;
};

const imageExtensions = ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"];
const imageUrlPattern = new RegExp(
  `^https?:\\/\\/.+\\.(${imageExtensions.join("|")})(\\?.*)?$`,
  "i"
);
const imageDataUrlPattern = /^data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml|avif);base64,[a-z0-9+/=]+$/i;

const lookalikeMap: Record<string, string> = {
  "@": "a",
  "$": "s",
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "!": "i",
  "|": "i",
  "€": "e",
  "£": "l",
  "α": "a",
  "а": "a",
  "ᴀ": "a",
  "ɓ": "b",
  "с": "c",
  "ⅽ": "c",
  "ԁ": "d",
  "е": "e",
  "ҽ": "e",
  "ƒ": "f",
  "ғ": "f",
  "ɡ": "g",
  "һ": "h",
  "і": "i",
  "ј": "j",
  "κ": "k",
  "ⅼ": "l",
  "м": "m",
  "ո": "n",
  "ο": "o",
  "р": "p",
  "զ": "q",
  "ѕ": "s",
  "տ": "t",
  "υ": "u",
  "ѵ": "v",
  "ԝ": "w",
  "х": "x",
  "у": "y",
  "ᴢ": "z",
  "*": ""
};

function mapLookalikes(input: string) {
  return Array.from(input)
    .map((char) => lookalikeMap[char] ?? char)
    .join("");
}

export function normalizeForMatching(input: string) {
  const lowered = input.toLowerCase().normalize("NFKD");
  const mapped = mapLookalikes(lowered);
  const normalized = mapped.replace(/[\u0300-\u036f]/g, "");
  const compacted = normalized.replace(/[^a-z0-9]/g, "");

  return {
    normalized: normalized.replace(/\s+/g, " ").trim(),
    compacted
  };
}

export function checkBlockedWords(message: string, blockedWords: string[]): FilterResult {
  const { normalized, compacted } = normalizeForMatching(message);
  const canonicalRules = blockedWords.map((word) => normalizeForMatching(word).compacted).filter(Boolean);
  const matchedRule = canonicalRules.find((rule) => compacted.includes(rule));

  return {
    original: message,
    normalized,
    compacted,
    matched: Boolean(matchedRule),
    matchedRule
  };
}

export function isImageUrl(input: string) {
  return imageUrlPattern.test(input.trim());
}

export function extractImageUrl(input: string) {
  const candidate = input.trim();
  return isImageUrl(candidate) ? candidate : null;
}

export function isImageSource(input: string) {
  const candidate = input.trim();
  return imageUrlPattern.test(candidate) || imageDataUrlPattern.test(candidate);
}

export function extractImageSource(input: string) {
  const candidate = input.trim();
  return isImageSource(candidate) ? candidate : null;
}
