// Unit tests for the complaint classifier (no database needed).
// The AI providers are HTTPS calls through fetch, so fetch is mocked:
// these tests never call a real API and never need a key.

import { jest } from "@jest/globals";
import { classifyWithKeywords } from "../services/ai/keywordClassifier.js";
import { classifyComplaint, resetClassifierState, validateAIResult } from "../services/ai/classifier.js";
import { aiConfig } from "../services/ai/providers.js";
import { tokens, similarity, DUPLICATE_THRESHOLD } from "../services/ai/duplicates.js";

const realFetch = globalThis.fetch;
const AI_ENV = ["GEMINI_API_KEY", "GROQ_API_KEY", "AI_PROVIDER", "AI_MODEL", "AI_TIMEOUT_MS"];
// Tests run in one process (--runInBand): put the env back for the other test files
const savedEnv = Object.fromEntries(AI_ENV.map((k) => [k, process.env[k]]));

const geminiReply = (obj) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }), { status: 200 });
const groqReply = (obj) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }] }), { status: 200 });

const good = { domain: "Internet", priority: "high", summary: "Wi-Fi down on floor 2.", tags: ["wifi", "outage"], confidence: 0.92 };

let fetchMock;
beforeEach(() => {
  for (const k of AI_ENV) delete process.env[k];
  resetClassifierState();
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("keyword classifier (fallback)", () => {
  test.each([
    ["Fan not working", "The ceiling fan in my room stopped working yesterday.", "Maintenance"],
    ["WiFi keeps disconnecting", "No internet on the second floor since morning.", "Internet"],
    ["Mess food is stale", "Dinner rice was stale and the curry tasted spoiled.", "Food"],
    ["Washroom is dirty", "The toilet on floor 3 smells and has not been cleaned, cockroaches everywhere.", "Cleanliness"],
    ["Laptop stolen", "My laptop was stolen from my room while I was in class.", "Security"],
  ])("%s -> %s", (title, description, expected) => {
    const r = classifyWithKeywords({ title, description });
    expect(r.domain).toBe(expected);
    expect(r.source).toBe("keywords");
    expect(r.confidence).toBeGreaterThan(0);
  });

  test("dangerous words make it urgent", () => {
    expect(classifyWithKeywords({ title: "Sparking switch board", description: "There is smoke from the socket." }).priority).toBe("urgent");
  });

  test("basic needs missing make it high", () => {
    expect(classifyWithKeywords({ title: "No water", description: "No water in the whole block since morning." }).priority).toBe("high");
  });

  test("suggestions are low and ordinary issues are medium", () => {
    expect(classifyWithKeywords({ title: "Suggestion", description: "It would be nice to paint the common room." }).priority).toBe("low");
    expect(classifyWithKeywords({ title: "Fan not working", description: "The fan is not working." }).priority).toBe("medium");
  });

  test("short words match whole words only ('ac' does not match 'back')", () => {
    expect(classifyWithKeywords({ title: "Back gate", description: "Strangers enter from the back gate at night." }).domain).toBe("Security");
  });

  test("no keyword at all -> Maintenance with zero confidence (UI asks to check)", () => {
    const r = classifyWithKeywords({ title: "Hello", description: "Something is wrong." });
    expect(r).toMatchObject({ domain: "Maintenance", confidence: 0, priority: "medium" });
  });

  test("summary is short and tags are at most 4", () => {
    const r = classifyWithKeywords({ title: "Fan", description: `${"The fan makes noise ".repeat(20)}. Second sentence.` });
    expect(r.summary.length).toBeLessThanOrEqual(140);
    expect(r.tags.length).toBeLessThanOrEqual(4);
  });
});

describe("provider selection", () => {
  test("no key -> keywords only", () => {
    expect(aiConfig()).toBeNull();
  });
  test("Gemini key -> gemini with default model; AI_MODEL overrides", () => {
    process.env.GEMINI_API_KEY = "g";
    expect(aiConfig()).toMatchObject({ name: "gemini", model: "gemini-3.5-flash-lite" });
    process.env.AI_MODEL = "gemini-other";
    expect(aiConfig().model).toBe("gemini-other");
  });
  test("AI_PROVIDER=groq picks Groq even if a Gemini key exists", () => {
    process.env.GEMINI_API_KEY = "g";
    process.env.GROQ_API_KEY = "q";
    process.env.AI_PROVIDER = "groq";
    expect(aiConfig()).toMatchObject({ name: "groq", model: "openai/gpt-oss-20b" });
  });
  test("AI_PROVIDER=none switches the AI off", () => {
    process.env.GEMINI_API_KEY = "g";
    process.env.AI_PROVIDER = "none";
    expect(aiConfig()).toBeNull();
  });
});

describe("classifyComplaint", () => {
  const input = { title: "WiFi down", description: "No internet on floor 2 since morning." };

  test("without a key it uses keywords and makes no network call", async () => {
    const r = await classifyComplaint(input);
    expect(r.source).toBe("keywords");
    expect(r.domain).toBe("Internet");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("Gemini: sends key in a header, asks for JSON with a schema, returns validated result", async () => {
    process.env.GEMINI_API_KEY = "secret-key";
    fetchMock.mockResolvedValueOnce(geminiReply(good));
    const r = await classifyComplaint(input);
    expect(r).toMatchObject({ ...good, source: "ai", model: "gemini:gemini-3.5-flash-lite" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("generativelanguage.googleapis.com");
    expect(url).not.toContain("secret-key"); // key never in the URL (it would end up in logs)
    expect(init.headers["x-goog-api-key"]).toBe("secret-key");
    const body = JSON.parse(init.body);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema.properties.domain.enum).toContain("Internet");
    expect(body.contents[0].parts[0].text).toContain("WiFi down");
  });

  test("Groq: OpenAI-style call with JSON mode", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    fetchMock.mockResolvedValueOnce(groqReply(good));
    const r = await classifyComplaint(input);
    expect(r.source).toBe("ai");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.authorization).toBe("Bearer groq-key");
    expect(JSON.parse(init.body).response_format).toEqual({ type: "json_object" });
  });

  test("same text twice -> second answer comes from the cache (one API call)", async () => {
    process.env.GEMINI_API_KEY = "k";
    fetchMock.mockResolvedValue(geminiReply(good));
    await classifyComplaint(input);
    const second = await classifyComplaint({ title: " wifi DOWN ", description: input.description });
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["a domain outside our list", geminiReply({ ...good, domain: "Parking" })],
    ["a priority outside our list", geminiReply({ ...good, priority: "critical" })],
    ["text that is not JSON", new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Internet, I think" }] } }] }), { status: 200 })],
    ["an empty answer", new Response(JSON.stringify({ candidates: [] }), { status: 200 })],
    ["a server error", new Response("oops", { status: 500 })],
  ])("falls back to keywords on %s", async (_label, response) => {
    process.env.GEMINI_API_KEY = "k";
    fetchMock.mockResolvedValueOnce(response);
    const r = await classifyComplaint(input);
    expect(r.source).toBe("keywords");
    expect(r.domain).toBe("Internet");
  });

  test("falls back when the AI is too slow (timeout)", async () => {
    process.env.GEMINI_API_KEY = "k";
    process.env.AI_TIMEOUT_MS = "50";
    fetchMock.mockImplementationOnce(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
    );
    const started = Date.now();
    const r = await classifyComplaint(input);
    expect(r.source).toBe("keywords");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("after a 429 (free quota used up) it pauses the AI instead of calling it every time", async () => {
    process.env.GEMINI_API_KEY = "k";
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 }));
    expect((await classifyComplaint(input)).source).toBe("keywords");
    expect((await classifyComplaint({ title: "Other", description: "Different text about the fan" })).source).toBe("keywords");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("a network error never throws", async () => {
    process.env.GEMINI_API_KEY = "k";
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(classifyComplaint(input)).resolves.toMatchObject({ source: "keywords" });
  });
});

describe("validateAIResult", () => {
  const fallback = { summary: "fallback summary" };
  test("cleans tags, clamps confidence, fills a missing summary", () => {
    const r = validateAIResult({ domain: "Food", priority: "low", summary: "", tags: ["Rice", "rice", 5, "a".repeat(50), "x", "y"], confidence: 7 }, fallback);
    expect(r.summary).toBe("fallback summary");
    expect(r.tags).toEqual(["rice", "a".repeat(24), "x", "y"]);
    expect(r.confidence).toBe(1);
  });
  test("rejects non-objects", () => {
    expect(validateAIResult(null, fallback)).toBeNull();
    expect(validateAIResult("Food", fallback)).toBeNull();
  });
});

describe("duplicate similarity", () => {
  test("same problem in different words scores above the threshold", () => {
    const a = tokens("No water in block B washrooms. No water in block B since morning");
    const b = tokens("Block B washrooms have no water since morning");
    expect(similarity(a, b)).toBeGreaterThanOrEqual(DUPLICATE_THRESHOLD);
  });
  test("different problems score below it", () => {
    const a = tokens("No water in block B washrooms since morning");
    const b = tokens("Mess dinner rice was stale today");
    expect(similarity(a, b)).toBeLessThan(DUPLICATE_THRESHOLD);
  });
});
