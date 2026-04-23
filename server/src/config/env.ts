import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  DATABASE_URL: z.string().default("file:./dev.db"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  BLOCKED_WORDS: z.string().default("fuck,shit,bitch,slur"),
  STRICT_BLOCKED_WORDS: z.string().default("fuck,shit,bitch,slur,idiot,loser"),
  TOXICITY_ENABLED: z.string().default("false"),
  TOXICITY_API_URL: z.string().optional(),
  TOXICITY_API_KEY: z.string().optional(),
  TOXICITY_THRESHOLD: z.coerce.number().default(0.7),
  AI_HELPER_ENABLED: z.string().default("false"),
  AI_HELPER_API_URL: z.string().optional(),
  AI_HELPER_API_KEY: z.string().optional(),
  AI_HELPER_MODEL: z.string().default("gpt-5-mini")
});

export const env = envSchema.parse(process.env);

export const flags = {
  toxicityEnabled: env.TOXICITY_ENABLED === "true",
  aiHelperEnabled: env.AI_HELPER_ENABLED === "true",
  blockedWords: env.BLOCKED_WORDS.split(",").map((word) => word.trim()).filter(Boolean),
  strictBlockedWords: env.STRICT_BLOCKED_WORDS.split(",").map((word) => word.trim()).filter(Boolean)
};
