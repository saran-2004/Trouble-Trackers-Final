// The fixed lists the classifier may answer with.
// Kept in one place so the Mongoose model, the routes, the AI prompt and the
// keyword fallback can never disagree.

export const DOMAINS = ["Maintenance", "Cleanliness", "Food", "Internet", "Security"];

// low < medium < high < urgent
export const PRIORITIES = ["low", "medium", "high", "urgent"];

// One-line meaning of each domain, used in the AI prompt
export const DOMAIN_HINTS = {
  Maintenance: "repairs: electricity, fans, lights, AC, plumbing, water supply, furniture, doors, locks, leaks",
  Cleanliness: "dirty rooms, washrooms, corridors, garbage, pests like cockroaches or rats, bad smell",
  Food: "mess or canteen: food quality, hygiene, timing, menu, drinking water in the mess",
  Internet: "Wi-Fi, LAN, slow or no internet, login portal, network outages",
  Security: "theft, strangers, harassment, fights, CCTV, guards, gates, safety threats",
};

export const PRIORITY_HINTS = {
  urgent: "danger to people or property right now: fire, sparks, electric shock, gas leak, flooding, injury, theft in progress, harassment",
  high: "a basic need is broken for many people or for a long time: no water, no power, no internet, broken room lock, unsafe food",
  medium: "a normal problem that should be fixed soon",
  low: "minor, cosmetic or a suggestion",
};
