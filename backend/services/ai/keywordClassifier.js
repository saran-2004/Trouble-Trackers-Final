// Deterministic keyword classifier: the fallback when no AI key is set,
// when the AI is slow, over its free quota, or returns something invalid.
// Same input always gives the same output, so it is easy to test.

import { DOMAINS } from "./categories.js";

// Keywords per domain. Multi-word phrases are matched as phrases.
const DOMAIN_KEYWORDS = {
  Maintenance: [
    "fan", "light", "lights", "bulb", "tube light", "switch", "socket", "plug", "electricity", "power",
    "power cut", "current", "ac", "air conditioner", "cooler", "geyser", "heater", "water", "tap", "pipe",
    "leak", "leaking", "leakage", "plumbing", "noise", "noisy", "cooling", "flush", "shower", "bed", "chair", "table", "cupboard", "wardrobe",
    "door", "window", "lock", "hinge", "broken", "repair", "not working", "wiring", "spark", "sparking",
    "short circuit", "ceiling", "wall", "crack", "lift", "elevator", "motor", "inverter",
  ],
  Cleanliness: [
    "dirty", "clean", "cleaning", "cleaned", "garbage", "trash", "dustbin", "waste", "smell", "stink", "stinking",
    "smelly", "washroom", "toilet", "bathroom", "urinal", "sweep", "sweeping", "mop", "dust", "cockroach",
    "cockroaches", "rat", "rats", "mosquito", "mosquitoes", "pest", "pests", "insects", "hygiene",
    "unhygienic", "clogged", "blocked drain", "drain", "stagnant", "moss", "housekeeping",
  ],
  Food: [
    "food", "mess", "canteen", "meal", "meals", "breakfast", "lunch", "dinner", "snacks", "rice", "curry",
    "chapati", "roti", "menu", "taste", "tasteless", "stale", "raw", "undercooked", "spoiled", "rotten",
    "food poisoning", "cook", "cooking", "plate", "plates", "served", "serving", "hair in", "worm",
    "insect in food", "drinking water", "water cooler", "oil", "salty", "spicy",
  ],
  Internet: [
    "wifi", "wi-fi", "internet", "network", "lan", "ethernet", "router", "access point", "bandwidth",
    "slow", "slow internet", "no internet", "connection", "disconnect", "disconnecting", "signal", "ping",
    "login portal", "captive portal", "online", "download", "upload speed", "speed", "ip address", "dns",
  ],
  Security: [
    "theft", "stolen", "steal", "stealing", "missing", "lost", "stranger", "strangers", "intruder",
    "trespass", "harass", "harassment", "harassing", "fight", "fighting", "assault", "threat", "threatening",
    "unsafe", "safety", "guard", "guards", "security", "cctv", "camera", "gate", "outsider", "outsiders",
    "drunk", "ragging", "bully", "bullying", "abuse",
  ],
};

// Words that raise (or lower) the urgency. Checked from most to least urgent.
const PRIORITY_KEYWORDS = [
  ["urgent", [
    "fire", "smoke", "burning smell", "spark", "sparking", "short circuit", "electric shock", "shock",
    "gas leak", "flood", "flooding", "injury", "injured", "bleeding", "unconscious", "theft", "stolen",
    "intruder", "harassment", "harassing", "assault", "ragging", "food poisoning", "collapsed", "emergency",
    "danger", "dangerous",
  ]],
  ["high", [
    "no water", "no electricity", "no power", "power cut", "no internet", "broken lock",
    "lock broken", "cannot lock", "can't lock", "leak", "leaking", "leakage", "overflow", "overflowing", "clogged",
    "blocked", "sick", "vomiting", "worm", "insect in food", "rotten", "spoiled", "stranger", "unsafe",
    "for days", "since days", "past week", "for a week", "whole week", "whole floor", "entire floor", "everyone", "all rooms",
  ]],
  ["low", [
    "suggestion", "suggest", "request", "would be nice", "minor", "small", "sometimes", "occasionally",
    "paint", "painting", "improve", "improvement",
  ]],
];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whole-word / whole-phrase match, case-insensitive ("ac" must not match "back")
const matcher = (phrase) => new RegExp(`(^|[^a-z0-9])${escape(phrase)}([^a-z0-9]|$)`, "i");
const compiled = Object.fromEntries(
  Object.entries(DOMAIN_KEYWORDS).map(([d, words]) => [d, words.map((w) => [w, matcher(w)])])
);
const compiledPriority = PRIORITY_KEYWORDS.map(([p, words]) => [p, words.map((w) => [w, matcher(w)])]);

// First sentence of the description (or the title), kept short
export const shortSummary = (title, description) => {
  const text = (description || "").replace(/\s+/g, " ").trim();
  const firstSentence = text.split(/(?<=[.!?])\s/)[0] || title || "";
  const base = firstSentence.length >= 15 ? firstSentence : `${title}. ${firstSentence}`.trim();
  return base.length > 140 ? `${base.slice(0, 137).trimEnd()}...` : base;
};

export const classifyWithKeywords = ({ title = "", description = "" }) => {
  const titleText = title.toLowerCase();
  const bodyText = description.toLowerCase();

  // Score each domain: a title hit counts double (titles are the clearest signal)
  const scores = {};
  const hits = {};
  for (const domain of DOMAINS) {
    scores[domain] = 0;
    hits[domain] = [];
    for (const [word, re] of compiled[domain]) {
      const inTitle = re.test(titleText);
      const inBody = re.test(bodyText);
      if (inTitle || inBody) {
        scores[domain] += (inTitle ? 2 : 0) + (inBody ? 1 : 0);
        hits[domain].push(word);
      }
    }
  }

  const ranked = [...DOMAINS].sort((a, b) => scores[b] - scores[a]);
  const best = ranked[0];
  const total = DOMAINS.reduce((sum, d) => sum + scores[d], 0);
  // Nothing matched: default to Maintenance with zero confidence, so the UI asks the student to check
  const domain = total === 0 ? "Maintenance" : best;
  const confidence = total === 0 ? 0 : Math.round((scores[best] / total) * 0.8 * 100) / 100;

  const fullText = `${titleText} ${bodyText}`;
  let priority = "medium";
  const priorityHits = [];
  for (const [level, words] of compiledPriority) {
    const found = words.filter(([, re]) => re.test(fullText)).map(([w]) => w);
    if (found.length) {
      priority = level;
      priorityHits.push(...found);
      break;
    }
  }

  const tags = [...new Set([...priorityHits, ...hits[domain]])].slice(0, 4);

  return {
    domain,
    priority,
    summary: shortSummary(title.trim(), description.trim()),
    tags,
    confidence,
    source: "keywords",
    model: null,
  };
};
