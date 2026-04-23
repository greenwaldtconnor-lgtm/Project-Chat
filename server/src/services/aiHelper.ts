import { env, flags } from "../config/env.js";

export async function getModerationHelperReply(prompt: string, context: unknown) {
  if (!flags.aiHelperEnabled || !env.AI_HELPER_API_URL || !env.AI_HELPER_API_KEY) {
    return "ChatGPT helper is disabled. Set AI_HELPER_ENABLED=true plus API settings to use this feature.";
  }

  try {
    const response = await fetch(env.AI_HELPER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.AI_HELPER_API_KEY}`
      },
      body: JSON.stringify({
        model: env.AI_HELPER_MODEL,
        messages: [
          {
            role: "system",
            content:
              "You are a moderation assistant for ProjectChat. Explain toxicity risks, summarize flagged content, and suggest proportionate moderation actions."
          },
          {
            role: "user",
            content: `Prompt: ${prompt}\n\nContext:\n${JSON.stringify(context, null, 2)}`
          }
        ]
      })
    });

    if (!response.ok) {
      return "ChatGPT helper request failed. Check API URL, model, and key settings.";
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      output_text?: string;
    };

    return data.output_text ?? data.choices?.[0]?.message?.content ?? "No AI response returned.";
  } catch {
    return "ChatGPT helper is currently unavailable.";
  }
}
