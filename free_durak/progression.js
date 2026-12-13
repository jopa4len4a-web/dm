/**
 * Free-play progression. No purchases, wallets, stakes, cash-out or gameplay advantages.
 * Persist the returned profile in the host application's own profile store.
 */
export const COSMETICS = Object.freeze({
  cardBacks: [
    { id: "classic", label: "Классика", unlockAt: 0 },
    { id: "midnight", label: "Полночь", unlockAt: 100 },
    { id: "frost", label: "Иней", unlockAt: 300 },
    { id: "copper", label: "Медь", unlockAt: 600 },
    { id: "aurora", label: "Северное сияние", unlockAt: 1000 },
  ],
  frames: [
    { id: "plain", label: "Без рамки", unlockAt: 0 },
    { id: "line", label: "Тонкая линия", unlockAt: 150 },
    { id: "royal", label: "Орнамент", unlockAt: 500 },
  ],
  emotes: [
    { id: "wave", label: "Приветствие", unlockAt: 0 },
    { id: "well_played", label: "Хорошая игра", unlockAt: 80 },
    { id: "thinking", label: "Думаю", unlockAt: 200 },
    { id: " gg", label: "До встречи", unlockAt: 350 },
  ],
});

export const VIP_TIERS = Object.freeze([
  { id: "rookie", label: "Новичок", xp: 0 },
  { id: "regular", label: "Постоянный игрок", xp: 150 },
  { id: "expert", label: "Знаток", xp: 500 },
  { id: "master", label: "Мастер", xp: 1200 },
]);

export function createProgressProfile(playerId) {
  if (playerId === undefined || playerId === null || String(playerId).trim() === "") {
    throw new TypeError("playerId is required");
  }
  return {
    playerId: String(playerId),
    xp: 0,
    completedMatches: 0,
    wins: 0,
    equipped: { cardBack: "classic", frame: "plain", emote: "wave" },
    matchIds: [],
    createdAt: Date.now(),
  };
}

export function getTier(xp) {
  return [...VIP_TIERS].reverse().find((tier) => xp >= tier.xp) ?? VIP_TIERS[0];
}

export function getUnlocked(profile) {
  const unlocked = {};
  for (const [category, items] of Object.entries(COSMETICS)) {
    unlocked[category] = items.filter((item) => profile.xp >= item.unlockAt).map((item) => item.id);
  }
  return unlocked;
}

/**
 * Record one completed casual match once. Participation grants 20 XP; a win adds 5 XP.
 * XP is progression only and cannot be bought, transferred, redeemed or wagered.
 */
export function recordMatch(profile, { matchId, winnerId, playerId = profile.playerId } = {}) {
  if (!matchId || typeof matchId !== "string") throw new TypeError("matchId is required");
  if (String(playerId) !== profile.playerId) throw new Error("Player profile mismatch");
  if (profile.matchIds.includes(matchId)) return structuredClone(profile);

  const next = structuredClone(profile);
  next.matchIds.push(matchId);
  next.completedMatches += 1;
  next.xp += 20 + (String(winnerId) === profile.playerId ? 5 : 0);
  if (String(winnerId) === profile.playerId) next.wins += 1;
  return next;
}

export function equipCosmetic(profile, category, itemId) {
  const slot = { cardBacks: "cardBack", frames: "frame", emotes: "emote" }[category];
  if (!slot) throw new Error("Unknown cosmetic category");
  const item = COSMETICS[category].find((entry) => entry.id === itemId);
  if (!item) throw new Error("Unknown cosmetic item");
  if (profile.xp < item.unlockAt) throw new Error("Cosmetic is locked");
  const next = structuredClone(profile);
  next.equipped[slot] = itemId;
  return next;
}
