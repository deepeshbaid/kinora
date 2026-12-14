import test from "node:test";
import assert from "node:assert/strict";
import { byId } from "../src/motion.js";
import {
  interpret,
  schedule,
  pickMoves,
  shuffleMoves,
  groups,
  optionsFor,
  totalSeconds,
} from "../src/plan.js";

test("default hour and complete interval budgets with two walking bookends", () => {
  const hour = schedule(interpret(""));
  assert.equal(hour.seconds, 3600);
  assert.equal(hour.rounds, 3);
  assert.equal(hour.moves.length, 8);
  for (const minutes of [5, 6, 10, 15, 20, 27, 30, 43, 45, 55, 60, 75, 90]) {
    for (const pace of ["easy", "steady", "brisk"]) {
      for (const focus of [[], ...Object.keys(groups).map((g) => [g])]) {
        const p = { ...interpret(""), minutes, focus, pace };
        const plan = schedule(p);
        assert.ok(plan, [minutes, pace, focus].join(" "));
        assert.equal(totalSeconds(plan.steps), 60 * minutes);
        assert.ok(
          plan.steps.every(
            (s) => s.seconds > 0 && Number.isInteger(s.seconds) && byId(s.id),
          ),
        );
        assert.equal(new Set(plan.moves).size, plan.moves.length);
        assert.equal(plan.steps[0].stage, "Warm-up");
        assert.equal(plan.steps.at(-1).stage, "Cool-down");
        assert.equal(
          plan.steps.filter((s) => s.stage === "Rest").length,
          plan.rounds * plan.moves.length,
        );
      }
    }
  }
});
test("time and mood from natural English, Hindi and Hinglish", () => {
  for (const [s, min, pace, focus] of [
    [
      "I feel exhausted. Twenty minutes on my legs and glutes",
      20,
      "easy",
      ["legs", "glutes"],
    ],
    ["आज मैं थका हूँ, बीस मिनट पैरों की कसरत", 20, "easy", ["legs"]],
    ["मुझे ४५ मिनट क्रिकेट खेलना है", 45, "steady", ["sports"]],
    ["Aaj thak gaya hu, aadha ghanta legs", 30, "easy", ["legs"]],
    [
      "full energy! arms and back for half an hour",
      30,
      "brisk",
      ["back", "arms"],
    ],
    ["Let's play football. 1 hour 15 minutes.", 75, "steady", ["sports"]],
    ["I don't know where to start", 60, "steady", []],
    ["खेलना है", 60, "steady", ["sports"]],
  ]) {
    const p = interpret(s);
    assert.equal(p.minutes, min, s);
    assert.equal(p.pace, pace, s);
    assert.deepEqual(p.focus, focus, s);
  }
});
test("pain and rest requests take priority over a workout", () => {
  const lower = [
    "squat",
    "legcurl",
    "hinge",
    "drive",
    "calf",
    "sideleg",
    "wide",
  ];
  for (const text of [
    "I am feeling pain in my hands. I want to do legs today.",
    "मेरे हाथ में दर्द है। आज ३० मिनट पैरों की कसरत करनी है।",
    "haath mein dard hai, legs karni hai",
  ]) {
    const p = interpret(text);
    assert.equal(p.handOnly, true, text);
    assert.equal(p.pace, "easy");
    assert.ok(schedule(p));
    assert.ok(optionsFor(p).every((id) => lower.includes(id)));
  }
  for (const text of [
    "chest pain",
    "knee injury",
    "wrist injury and legs",
    "hand pain",
    "hands and legs hurt",
    "my hands and knees hurt",
    "I want a rest day",
    "घुटने में दर्द",
    "आराम करना है",
    "wrist pain and back pain",
    "20 minutes, feeling dizzy",
    "2 hours",
    "3 minutes",
  ])
    assert.equal(schedule(interpret(text)), null, text);
});
test("sport and exclusions constrain alternatives, shuffle preserves choices", () => {
  assert.notDeepEqual(
    pickMoves(interpret("I feel exhausted")),
    pickMoves(interpret("I feel motivated")),
  );
  assert.ok(pickMoves(interpret("cricket for 30 minutes")).includes("bowl"));
  assert.ok(pickMoves(interpret("मुझे फुटबॉल खेलना है")).includes("kick"));
  const p = interpret("legs and arms, no chest");
  assert.ok(!optionsFor(p).includes("pushup"));
  const before = pickMoves(p),
    after = shuffleMoves(before, () => 0.99);
  assert.notDeepEqual(before, after);
  assert.deepEqual(before.toSorted(), after.toSorted());
  assert.ok(!optionsFor(interpret("play sports no jumping")).includes("shot"));
});
