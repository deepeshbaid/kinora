// The recommender only chooses IDs from the movement library. Explicit constraints
// and omissions take precedence over any inferred preference.
export const groups = {
  legs: ["Legs", "squat legcurl hinge drive calf sideleg wide chair"],
  glutes: ["Glutes", "hinge sideleg wide squat balance chair"],
  core: ["Core & balance", "drive tree balance sideleg warrior chair"],
  back: ["Back", "row fly hinge balance"],
  chest: ["Chest", "pushup"],
  shoulders: ["Shoulders", "raise press front fly mountain"],
  arms: ["Arms", "curl extend pushup press row"],
  yoga: ["Yoga", "mountain chair warrior tree balance"],
  sports: ["Sports", "kick shot bowl serve swing pitch run"],
};
const ids = (k) => groups[k][1].split(" ");
const full =
  "squat row drive pushup hinge raise sideleg curl mountain calf legcurl tree".split(
    " ",
  );
const upper = "curl raise row extend press front fly pushup mountain".split(
  " ",
);
const lower = "squat legcurl hinge drive calf sideleg wide".split(" ");
const sportNames = {
  kick: ["Football", /football|soccer|फुटबॉल|फुटबाल/],
  bowl: ["Cricket", /cricket|bowling|क्रिकेट|बॉलिंग/],
  serve: ["Tennis", /tennis|टेनिस/],
  shot: ["Basketball", /basketball|बास्केटबॉल/],
  pitch: ["Baseball", /baseball|बेसबॉल/],
  run: ["Running", /\brun(?:ning)?\b|jogging|दौड़|दौड|रनिंग/],
};
const targets = {
  legs: /\b(?:legs?|lower body|quads?|hamstrings?|calves|calf|thighs?|pair|pairo[n]?|taang\w*|tang|squats?)\b|पैर|पांव|पाँव|टांग|टाँग|जांघ|लेग|स्क्वैट|लोअर बॉडी/gu,
  glutes: /\b(?:hips?|glutes?|butt)\b|कूल्ह|ग्लूट|हिप्स/gu,
  core: /\b(?:abs|core|belly|balance|pet)\b|पेट|संतुलन|कोर|एब्स/gu,
  back: /\b(?:back|peeth|pith|lats?)\b|पीठ|बैक/gu,
  chest: /\b(?:chest|pecs?|seena|push ?ups?)\b|छाती|सीन[ाे]|चेस्ट|पुश ?अप/gu,
  shoulders: /\b(?:shoulders?|delts?|kandh\w*)\b|कंध|शोल्डर/gu,
  arms: /\b(?:arms?|biceps?|triceps?|baazu|baju|hands?|haa?th\w*)\b|बांह|बाज़ू|हाथ|आर्म|बाइसेप|ट्राइसेप/gu,
  yoga: /\b(?:yog[a]?|asan\w*)\b|योग|आसन/gu,
  sports: /\b(?:sports?|games?|khel\w*|athletic)\b|खेल|स्पोर्ट/gu,
};
const avoid =
  /\b(?:no|without|avoid|skip|except|don't want|dont want|not|never|exclude|off|rest my|bina)\s+(?:my |any |the )?$|बिना\s*$/u;
const negative =
  /^\s*(?:नहीं|नही|मत |को आराम|के बिना|nahi|nahin|mat |ko rest|ke bina|off\b)/u;
const hand =
  /\b(?:hands?|wrists?|palms?|fingers?|hath\w*|haath\w*|kalai\w*)\b|हाथ|कलाई|हथेली|उंगली|उँगली/;
const otherBody =
  /\b(?:knees?|elbows?|ankles?|feet|foot|toe|neck|spine|head|stomach|joints?|ghut\w*|kamar)\b|घुट|गर्दन|कमर|सिर|टखन/;
const pain =
  /pain|ache\b|aching|hurts?|sore|injur|sprain|strain|swoll|swelling|dard|chot\b|dukh|दर्द|पीड़ा|चोट|दुख|सूजन|मोच|पेन है/;
const emergency =
  /chest (?:pain|pressure|tight|hurts?)|short(?:ness)? of breath|can.?t breathe|difficulty breathing|faint|dizz|numb|severe|सीने में दर्द|सांस|साँस|बेहोश|चक्कर|सुन्न|तेज दर्द|तेज़ दर्द|saans|behosh|chakkar|tez dard/;
const numbers = {
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  "forty five": 45,
  sixty: 60,
  ninety: 90,
  दस: 10,
  पंद्रह: 15,
  पन्द्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  चालीस: 40,
  पैंतालीस: 45,
  साठ: 60,
  नब्बे: 90,
  bees: 20,
  tees: 30,
  pachis: 25,
  paitalis: 45,
  saath: 60,
  das: 10,
};
function duration(t) {
  if (
    /(?:half an?|half|आधा|आधे|aadha|adha)\s*(?:hr|hour|घंट|घण्ट|ghant)/.test(t) &&
    !/one and/.test(t)
  )
    return 30;
  if (/(?:one and a half|डेढ़|डेढ|dedh)\s*(?:hr|hour|घंट|घण्ट|ghant)/.test(t))
    return 90;
  const match = t.match(
    /(\d+(?:\.\d+)?)\s*(h(?:ours?|rs?)?\b|घंट[ेा]|ghant[ae])(?:\s+(\d+)\s*(?:min|मिनट))?/,
  );
  if (match) return Number(match[1]) * 60 + Number(match[3] || 0);
  const min = t.match(
    new RegExp(
      "(\\d+|" +
        Object.keys(numbers).join("|") +
        ")\\s*(?:min(?:ute)?s?\\b|मिनट|मिनिट|मिनट्स|m\\b)",
    ),
  );
  if (min) return numbers[min[1]] ?? Number(min[1]);
  if (/(?:\b(?:one|an?|ek)|एक)\s*(?:hour|hr|घंट|घण्ट|ghant)/.test(t)) return 60;
  if (/quick|जल्दी|jaldi|short workout/.test(t)) return 15;
  return null;
}
// Small character n-gram nearest-neighbour model. Training examples stay in the app.
// IDF downweights common fragments. Only the pace uses statistical inference.
const samples = {
  easy: [
    "tired",
    "low energy",
    "exhausted",
    "overwhelmed",
    "drained",
    "rough day",
    "need to unwind",
    "low mood",
    "sad",
    "anxious",
    "lazy",
    "उदास",
    "तनाव",
    "सुस्त",
    "udas",
    "kam josh",
    "feeling drained",
    "easy day",
    "easy",
    "light",
    "take it easy",
    "light workout",
    "beginner",
    "gentle",
    "slow",
    "relax",
    "stressed out",
    "not much energy",
    "sleepy",
    "sore muscles",
    "थका",
    "थकी",
    "थकान",
    "आराम से",
    "हल्का",
    "धीरे",
    "शुरुआत",
    "ऊर्जा कम",
    "थक गया",
    "थक गई",
    "thak gaya",
    "thaki",
    "thaka",
    "halka",
    "halke",
    "aaram se",
    "aasan",
    "kam energy",
    "light exercise",
  ],
  steady: [
    "normal",
    "moderate",
    "steady",
    "regular session",
    "balanced",
    "usual",
    "सामान्य",
    "मध्यम",
    "रोज जैसा",
    "ठीक",
    "नॉर्मल",
    "theek",
    "medium",
  ],
  brisk: [
    "energetic",
    "excited",
    "motivated",
    "strong",
    "जोशीला",
    "जोशीली",
    "उत्साहित",
    "feeling strong",
    "high energy",
    "intense",
    "brisk",
    "push myself",
    "ready to sweat",
    "challenging",
    "pumped",
    "fast workout",
    "hard workout",
    "full power",
    "जोश",
    "दमदार",
    "तेज",
    "ऊर्जा से भरपूर",
    "कठिन",
    "जोरदार",
    "एनर्जी से भरा",
    "josh",
    "tez",
    "full energy",
    "mushkil",
  ],
};
function grams(s) {
  const result = new Set();
  for (const word of s.split(/[^\p{L}\p{M}]+/u).filter((w) => w.length >= 3)) {
    const padded = "^" + word + "$";
    for (let i = 0; i < padded.length - 2; i++)
      result.add(padded.slice(i, i + 3));
  }
  return result;
}
const trained = Object.entries(samples).flatMap(([pace, examples]) =>
  examples.map((e) => ({ pace, features: grams(e) })),
);
const idf = new Map();
for (const { features } of trained)
  for (const g of features) idf.set(g, (idf.get(g) || 0) + 1);
function inferPace(t) {
  if (
    /not (?:intense|hard|energetic)|no energy|not feeling energetic|कम ऊर्जा|थक|no jumping/.test(
      t,
    )
  )
    return "easy";
  if (/not tired|not easy/.test(t)) return "steady";
  const q = grams(t);
  const votes = { easy: 0, steady: 0, brisk: 0 };
  const nearest = trained
    .map(({ pace, features }) => {
      let shared = 0,
        total = 0,
        matches = 0;
      for (const f of features) {
        const weight = Math.log((trained.length + 1) / idf.get(f));
        total += weight;
        if (q.has(f)) {
          shared += weight;
          matches++;
        }
      }
      const score = matches >= 3 ? shared / total : 0;
      return { pace, score };
    })
    .filter((r) => r.score >= 0.69)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  for (const r of nearest) votes[r.pace] += r.score ** 3;
  return nearest.length
    ? Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]
    : "steady";
}
export function interpret(raw) {
  const t = raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (c) => c.charCodeAt(0) - 2406)
    .replace(/[-–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const requested = duration(t);
  const selected = new Set(),
    excluded = new Set();
  for (const [name, re] of Object.entries(targets))
    for (const x of t.matchAll(re)) {
      const left = t.slice(0, x.index),
        right = t.slice(x.index + x[0].length);
      (avoid.test(left) || negative.test(right) ? excluded : selected).add(
        name,
      );
    }
  const upperBody = /upper body|ऊपरी शरीर|अपर बॉडी/.test(t);
  if (upperBody)
    for (const k of ["arms", "back", "shoulders", "chest"])
      (/(?:avoid|no|skip) upper body/.test(t) ? excluded : selected).add(k);
  const sport = Object.keys(sportNames).find((k) => {
    const match = t.match(sportNames[k][1]);
    return (
      match &&
      !avoid.test(t.slice(0, match.index)) &&
      !negative.test(t.slice(match.index + match[0].length))
    );
  });
  if (sport && !excluded.has("sports")) selected.add("sports");
  if (/full body|whole body|पूरा शरीर/.test(t)) selected.clear();
  const sore = pain.test(t);
  const hands = hand.test(t);
  const red = emergency.test(t) || (sore && selected.has("chest"));
  // Only allow a limited preview for a clearly localised hand/wrist mention.
  const bodyPain = t
    .split(/[,;.!?।]|\b(?:and|but|aur|so|today|want)\b|और|लेकिन/)
    .some(
      (part) =>
        pain.test(part) &&
        !hand.test(part) &&
        (otherBody.test(part) ||
          Object.entries(targets).some(
            ([g, re]) => g !== "arms" && part.match(re),
          )),
    );
  const handOnly =
    hands &&
    sore &&
    (selected.has("legs") || selected.has("glutes")) &&
    !/injur|sprain|swoll|swelling|चोट|सूजन|मोच|fracture|broken/.test(t) &&
    !otherBody.test(t) &&
    !bodyPain &&
    !/(?:hands?|wrists?) and (?:legs?|arms?|back|shoulders?|hips?)|(?:legs?|arms?|back|shoulders?|hips?) and (?:my )?(?:hands?|wrists?)|हाथ और पैर|हाथ पैर|पैर और हाथ/.test(
      t,
    ) &&
    (t.match(new RegExp(pain.source, "g")) || []).length === 1;
  const avoidHands =
    (hands && (sore || excluded.has("arms"))) ||
    /no grip|hands? free|no weight on (?:my )?hands|हाथों पर जोर नहीं/.test(t);
  if (avoidHands) {
    for (const k of [
      "arms",
      "shoulders",
      "back",
      "chest",
      "sports",
      "yoga",
      "core",
    ])
      excluded.add(k);
    if (!selected.has("glutes")) selected.add("legs");
  }
  for (const g of excluded) selected.delete(g);
  const restDay =
    /^(?:rest|आराम|aaram)$|\b(?:rest day|no workout|no exercise|need a break|want to rest|skip workout|rest today)\b|आराम (?:कर|चाह)|आज कसरत नहीं|आज वर्कआउट नहीं/.test(
      t,
    );
  let blocked = red
    ? "urgent"
    : sore && !handOnly
      ? "pain"
      : restDay
        ? "rest"
        : requested !== null && (requested < 5 || requested > 90)
          ? "duration"
          : null;
  const pace = sore ? "easy" : inferPace(t);
  return {
    minutes:
      requested == null || blocked === "duration" ? 60 : Math.round(requested),
    focus: [...selected],
    excluded: [...excluded],
    handOnly,
    avoidHands,
    pace,
    sport: selected.has("sports") ? sport : null,
    blocked,
    lowImpact: /no jump|no impact|low impact|बिना कूद|कूदना नहीं/.test(t),
  };
}
export const sportLabel = (id) => sportNames[id]?.[0];
export const paceWork = { easy: 25, steady: 40, brisk: 50 };
export const clockText = (s) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
export const totalSeconds = (steps) =>
  steps.reduce((sum, s) => sum + s.seconds, 0);
export function optionsFor(pref) {
  const omit = new Set(
    pref.excluded
      .filter((g) => !pref.avoidHands || ["legs", "glutes"].includes(g))
      .flatMap(ids),
  );
  if (pref.lowImpact || pref.pace === "easy")
    for (const i of ["jump", "shot", "run", "sprint"]) omit.add(i);
  const allowed = (id) =>
    !omit.has(id) && (!pref.avoidHands || lower.includes(id));
  const focus = pref.focus;
  const named = pref.sport && focus.includes("sports") ? pref.sport : null;
  const buckets = focus.length
    ? focus.map((k) => {
        if (k === "sports" && named)
          return [
            named,
            ...(named === "bowl" ? ["swing"] : []),
            "drive",
            "calf",
            "hinge",
            "sideleg",
            "squat",
          ];
        return ids(k);
      })
    : [
        pref.pace === "easy"
          ? [
              "calf",
              "mountain",
              "legcurl",
              "curl",
              "sideleg",
              "front",
              "hinge",
              "drive",
              ...full,
            ]
          : pref.pace === "brisk"
            ? [
                "squat",
                "pushup",
                "drive",
                "row",
                "wide",
                "press",
                "legcurl",
                "raise",
                ...full,
              ]
            : full,
      ];
  const pool = new Set();
  for (let i = 0; i < Math.max(...buckets.map((list) => list.length)); i++)
    for (const list of buckets)
      if (list[i] && allowed(list[i])) pool.add(list[i]);
  if (!pool.size || (named && !pool.has(named))) return [];
  // A narrow focus gets complementary movements, to avoid repeating a single drill for an hour.
  if (pool.size < 5) {
    const complement = focus.some((k) =>
      ["arms", "chest", "back", "shoulders"].includes(k),
    )
      ? upper
      : lower;
    for (const id of complement) if (allowed(id)) pool.add(id);
  }
  return [...pool];
}
export function pickMoves(pref) {
  const pool = optionsFor(pref);
  const count = Math.min(
    pool.length,
    Math.max(pref.focus.length, 3, Math.min(9, Math.ceil(pref.minutes / 8))),
  );
  return pool.slice(0, count);
}
export function shuffleMoves(moves, random = Math.random) {
  const copy = moves.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.length > 1 && copy.every((v, i) => v === moves[i]))
    copy.push(copy.shift());
  return copy;
}
// Allocate every second once. Short intervals share integer rounding across rests.
export function schedule(pref, moves = pickMoves(pref)) {
  if (pref.blocked || !moves.length) return null;
  const seconds = pref.minutes * 60;
  const bookend = Math.min(300, Math.floor(seconds / 10));
  const middle = seconds - 2 * bookend;
  const rounds = Math.max(
    1,
    Math.min(
      pref.minutes > 70 ? 5 : 4,
      Math.round(middle / (moves.length * 120)),
    ),
  );
  const count = rounds * moves.length;
  const slot = Math.floor(middle / count);
  const work = Math.min(paceWork[pref.pace], Math.floor(slot * 0.64));
  const rest = slot - work;
  if (rest > 200 || work < 12) return null;
  const steps = [{ id: "walk", stage: "Warm-up", seconds: bookend }];
  for (let i = 0; i < count; i++) {
    const id = moves[i % moves.length],
      round = Math.floor(i / moves.length) + 1;
    steps.push(
      { id, stage: "Move", seconds: work, round },
      {
        id,
        stage: "Rest",
        seconds: rest + (i < middle % count ? 1 : 0),
        round,
      },
    );
  }
  steps.push({ id: "walk", stage: "Cool-down", seconds: bookend });
  return {
    steps,
    work,
    rest,
    extra: middle % count > 0,
    bookend,
    rounds,
    moves,
    seconds,
  };
}
