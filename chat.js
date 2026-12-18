import OpenAI from "openai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const question = String(req.body?.question || "").trim();
    const languageCode = req.body?.language || "en";

    const language =
      languageCode === "ur" ? "Urdu" :
      languageCode === "sd" ? "Sindhi" : "English";

    if (!question) {
      return res.status(400).json({ error: "Please enter a question." });
    }

    const systemPrompt = `You are Sindhi AI Learning Assistant, created by Rizwan Ali Jamali, a Class 10 student. You are a helpful school tutor. Answer in ${language}. Explain subjects using simple words and examples.`;
    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: question }
    ];

    // Try Groq first. If it fails, automatically try OpenRouter.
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
        if (answer) return res.status(200).json({ answer, provider: "groq" });
        throw new Error("Groq returned an empty answer.");
      } catch (error) {
        console.error("Groq API failed; trying OpenRouter:", error.message);
      }
    }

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

        const response = await openrouter.chat.completions.create({
          model: "openrouter/free",
          messages,
          max_tokens: 700
        });

        const answer = response.choices?.[0]?.message?.content;
        if (answer) return res.status(200).json({ answer, provider: "openrouter" });
        throw new Error("OpenRouter returned an empty answer.");
      } catch (error) {
        console.error("OpenRouter API error:", error.message);
        return res.status(502).json({
          error: "Both AI providers failed. Check the API keys, free-model availability, and provider usage limits."
        });
      }
    }

    return res.status(500).json({
      error: "No AI API key is configured. Add GROQ_API_KEY and/or OPENROUTER_API_KEY in Vercel Environment Variables."
    });
  } catch (error) {
    console.error("Chat API error:", error.message);
    return res.status(500).json({ error: "The AI request could not be completed." });
  }
}
