import { env, flags } from "../config/env.js";

type ToxicityResult = {
  flagged: boolean;
  score?: number;
  reason?: string;
};

export async function detectToxicity(text: string): Promise<ToxicityResult> {
  if (!flags.toxicityEnabled || !env.TOXICITY_API_URL) {
    return { flagged: false };
  }

  try {
    const response = await fetch(env.TOXICITY_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.TOXICITY_API_KEY ? { Authorization: `Bearer ${env.TOXICITY_API_KEY}` } : {})
      },
      body: JSON.stringify({ text })
    });

    if (!response.ok) {
      return { flagged: false };
    }

    const data = (await response.json()) as { toxic?: boolean; score?: number; reason?: string };
    return {
      flagged: Boolean(data.toxic || (data.score ?? 0) >= env.TOXICITY_THRESHOLD),
      score: data.score,
      reason: data.reason ?? "Potentially toxic content"
    };
  } catch {
    return { flagged: false };
  }
}
