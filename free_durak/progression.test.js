import test from "node:test";
import assert from "node:assert/strict";
import {
  createProgressProfile, recordMatch, getTier, getUnlocked, equipCosmetic,
} from "./progression.js";

test("new profile starts with only default cosmetics", () => {
  const profile = createProgressProfile("p1");
  assert.equal(profile.xp, 0);
  assert.deepEqual(getUnlocked(profile).cardBacks, ["classic"]);
  assert.equal(getTier(0).id, "rookie");
});

test("completed casual match grants progression XP; win gives a small bonus", () => {
  const start = createProgressProfile("p1");
  const loss = recordMatch(start, { matchId: "m1", winnerId: "p2" });
  assert.equal(loss.xp, 20);
  const win = recordMatch(loss, { matchId: "m2", winnerId: "p1" });
  assert.equal(win.xp, 45);
  assert.equal(win.completedMatches, 2);
  assert.equal(win.wins, 1);
  assert.equal(start.xp, 0, "input profile is immutable");
});

test("duplicate match event cannot grant XP twice", () => {
  const profile = recordMatch(createProgressProfile("p1"), { matchId: "m1", winnerId: "p1" });
  const duplicate = recordMatch(profile, { matchId: "m1", winnerId: "p1" });
  assert.equal(duplicate.xp, profile.xp);
  assert.equal(duplicate.completedMatches, 1);
});

test("cosmetics unlock by XP and cannot be equipped early", () => {
  const profile = createProgressProfile("p1");
  assert.throws(() => equipCosmetic(profile, "cardBacks", "midnight"), /locked/);
  const progressed = { ...profile, xp: 100 };
  const equipped = equipCosmetic(progressed, "cardBacks", "midnight");
  assert.equal(equipped.equipped.cardBack, "midnight");
  assert.equal(profile.equipped.cardBack, "classic");
  assert.equal(getTier(500).id, "expert");
});

test("invalid profile and cosmetic references are rejected", () => {
  assert.throws(() => createProgressProfile(""), /playerId/);
  assert.throws(() => equipCosmetic(createProgressProfile("p1"), "boosts", "undo"), /category/);
});
