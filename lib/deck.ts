const SUITS = ["S", "H", "D", "C"];
const RANKS = ["2","3","4","5","6","7","8","9","10","Q","K","A"];

// Build a full deck with no Jacks, but keep one-eyed and two-eyed jacks separate
export const TWO_EYED_JACKS = ["JD", "JC"]; // wild - place anywhere
export const ONE_EYED_JACKS = ["JH", "JS"]; // remove opponent chip

function buildDeck(): string[] {
  const deck: string[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(rank + suit);
    }
  }
  // Add jacks back as special cards
  deck.push(...TWO_EYED_JACKS, ...TWO_EYED_JACKS);
  deck.push(...ONE_EYED_JACKS, ...ONE_EYED_JACKS);
  return deck;
}

export function shuffledDeck(): string[] {
  const deck = buildDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function getHandSize(playerCount: number): number {
  if (playerCount <= 2) return 7;
  if (playerCount === 3) return 6;
  return 5;
}