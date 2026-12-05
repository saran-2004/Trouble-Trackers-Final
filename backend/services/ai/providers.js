// Thin wrappers around the two free LLM APIs we support.
// Each one takes the prompt and returns the model's JSON answer as an object,
// or throws. They never decide anything themselves: validation and the
// keyword fallback live in classifier.js.
//
// Both are plain HTTPS calls with fetch (no SDK dependency), with a timeout.

import { DOMAINS, PRIORITIES } from "./categories.js";

const env = (name) => (process.env[name] || "").trim();

export const DEFAULT_MODELS = {
  gemini: "gemini-3.5-flash-lite",
  groq: "openai/gpt-oss-20b",
};

// Which provider is active. AI_PROVIDER can force one; otherwise the first key found wins.
// Returns null when no key is set: the app then uses the keyword classifier only.
export const aiConfig = () => {
  const forced = env("AI_PROVIDER").toLowerCase();
  if (forced === "none" || forced === "keywords") return null;
  const keys = { gemini: env("GEMINI_API_KEY"), groq: env("GROQ_API_KEY") };
  const name = forced in keys ? forced : keys.gemini ? "gemini" : keys.groq ? "groq" : null;
  if (!name || !keys[name]) return null;
  return {
    name,
    apiKey: keys[name],
    model: env("AI_MODEL") || DEFAULT_MODELS[name],
    timeoutMs: Number(env("AI_TIMEOUT_MS")) || 8000,
  };
};

// The shape we ask Gemini for (its OpenAPI-style schema uses upper-case type names).
// The enums make the model pick only from our lists.
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    domain: { type: "STRING", enum: DOMAINS },
    priority: { type: "STRING", enum: PRIORITIES },
    summary: { type: "STRING" },
    tags: { type: "ARRAY", items: { type: "STRING" } },
    confidence: { type: "NUMBER" },
  },
  required: ["domain", "priority", "summary", "tags", "confidence"],
};

export class AIError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AIError";
    this.status = status;
  }
}

const postJson = async (url, headers, body, timeoutMs) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  if (!response.ok) {
    // Never include the key; only the status and the start of the error body
    throw new AIError(`AI provider responded ${response.status}: ${text.slice(0, 200)}`, response.status);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new AIError("AI provider returned a non-JSON response");
  }
};

const parseModelJson = (raw) => {
  if (typeof raw !== "string" || !raw.trim()) throw new AIError("AI returned an empty answer");
  // Some models wrap JSON in ```json fences; strip them
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AIError("AI answer was not valid JSON");
  }
};

// Google Gemini (AI Studio key). Structured output: responseMimeType + responseSchema.
const callGemini = async ({ apiKey, model, timeoutMs }, { system, user }) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const data = await postJson(
    url,
    { "x-goog-api-key": apiKey },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 400,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    },
    timeoutMs
  );
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
  return parseModelJson(text);
};

// Groq (OpenAI-compatible API). JSON mode: response_format json_object.
const callGroq = async ({ apiKey, model, timeoutMs }, { system, user }) => {
  const data = await postJson(
    "https://api.groq.com/openai/v1/chat/completions",
    { authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0,
      max_completion_tokens: 1024,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    },
    timeoutMs
  );
  return parseModelJson(data?.choices?.[0]?.message?.content);
};

export const callProvider = (config, prompt) =>
  config.name === "groq" ? callGroq(config, prompt) : callGemini(config, prompt);
