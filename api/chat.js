import OpenAI from "openai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const question = String(req.body?.question || "").trim();
  const languageCode = req.body?.language || "en";

  const language =
    languageCode === "ur" ? "Urdu" :
    languageCode === "sd" ? "Sindhi" :
    "English";

  if (!question) {
    return res.status(400).json({ error: "Please enter a question." });
  }

  const messages = [
    {
      role: "system",
      content: `You are Sindhi AI Learning Assistant, created by Rizwan Ali Jamali. You are a helpful school tutor. Answer in ${language}. Explain subjects using simple words and examples.`
    },
    { role: "user", content: question }
  ];

  const errors = [];

  // Try Groq first (primary provider).
  if (process.env.GROQ_API_KEY) {
    try {
      const groq = new OpenAI({
        apiKey: process.env.GROQ_API_KEY,
        baseURL: "https://api.groq.com/openai/v1"
      });

      const response = await groq.chat.completions.create({
        model: "openai/gpt-oss-20b",
        messages,
        max_tokens: 700
      });

      const answer = response.choices?.[0]?.message?.content;
      if (!answer) throw new Error("Groq returned an empty answer.");

      return res.status(200).json({ answer, provider: "groq" });
    } catch (error) {
      console.error("Groq API error:", error.message);
      errors.push(`Groq: ${error.message}`);
    }
  }

  // If Groq is unavailable, try OpenRouter as the fallback provider.
  if (process.env.OPENROUTER_API_KEY) {
    try {
      const openrouter = new OpenAI({
        apiKey: process.env.OPENROUTER_API_KEY,
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": "https://sindhi-ai-learning-assistant.vercel.app",
          "X-Title": "Sindhi AI Learning Assistant"
        }
      });

      const model = process.env.OPENROUTER_MODEL || "openai/gpt-oss-20b:free";
      const response = await openrouter.chat.completions.create({
        model,
        messages,
        max_tokens: 700
      });

      const answer = response.choices?.[0]?.message?.content;
      if (!answer) throw new Error("OpenRouter returned an empty answer.");

      return res.status(200).json({ answer, provider: "openrouter" });
    } catch (error) {
      console.error("OpenRouter API error:", error.message);
      errors.push(`OpenRouter: ${error.message}`);
    }
  }

  const missingKeys = [];
  if (!process.env.GROQ_API_KEY) missingKeys.push("GROQ_API_KEY");
  if (!process.env.OPENROUTER_API_KEY) missingKeys.push("OPENROUTER_API_KEY");

  return res.status(500).json({
    error: missingKeys.length === 2
      ? "Both GROQ_API_KEY and OPENROUTER_API_KEY are missing in Vercel Environment Variables."
      : "Both AI providers failed. Check Vercel Function Logs, API keys, model access, and usage limits.",
    details: errors
  });
}
