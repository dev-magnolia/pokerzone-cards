/**
 * @pokerzon/cards/hands: which hand wins. High poker, the best five of five to seven cards, also with the
 * Short Deck order. And Omaha: with four cards in hand, exactly two of them play with three of the board.
 * A card here is its letter form, "Ah" (`parseCardList` reads it from text).
 */
const RANKS = "23456789TJQKA";
const SUITS = "shdc";

const CATEGORIES = [
  "High card",
  "One pair",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
  "Royal flush",
] as const;

export type HandCategory = (typeof CATEGORIES)[number];

// How many of a score's ranks make the hand; the ones after them are kickers
const MAIN_RANKS: Record<HandCategory, number> = {
  "High card": 1,
  "One pair": 1,
  "Two pair": 2,
  "Three of a kind": 1,
  Straight: 1,
  Flush: 5,
  "Full house": 2,
  "Four of a kind": 1,
  "Straight flush": 1,
  "Royal flush": 1,
};

const RANK_NAMES = [
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "jack",
  "queen",
  "king",
  "ace",
];

type Card = { text: string; rank: number; suit: string };
// strength: the place of the category in the game's order
type Best = { category: number; strength: number; ranks: number[]; cards: string[] };

export type HandComparison = {
  winner: "a" | "b" | "split";
  a: { category: HandCategory; cards: string[] };
  b: { category: HandCategory; cards: string[] };
  reason: string;
  // Two hands of one category: the cards of the first rank that differs, a kicker or a part of the hand
  deciding: { a: string[]; b: string[] } | null;
  // The board has fewer than five cards: later ones can change the winner
  isFinal: boolean;
};

// "Ah Kd", "ah,kd", "10h Kd" or "AhKd"; null when a part is not a card
export function parseCardList(input: string): string[] | null {
  const text = input.replace(/10/g, "T").replace(/[\s,]+/g, "");
  if (text.length % 2) return null;
  const cards = text.match(/../g) ?? [];
  const normalized = cards.map((card) => card[0]!.toUpperCase() + card[1]!.toLowerCase());
  return normalized.every((card) => RANKS.includes(card[0]!) && SUITS.includes(card[1]!))
    ? normalized
    : null;
}

const toCard = (text: string): Card => ({ text, rank: RANKS.indexOf(text[0]!), suit: text[1]! });

// Short Deck (36 cards, the WSOP order): a flush beats a full house, and the ace plays low before the six
const FLUSH = CATEGORIES.indexOf("Flush");
const FULL_HOUSE = CATEGORIES.indexOf("Full house");
const getStrength = (category: number, isShortDeck: boolean) => {
  if (!isShortDeck) return category;
  return category === FLUSH ? FULL_HOUSE : category === FULL_HOUSE ? FLUSH : category;
};

function scoreFive(cards: Card[], isShortDeck: boolean): Best {
  const counts = new Map<number, Card[]>();
  for (const card of cards) counts.set(card.rank, [...(counts.get(card.rank) ?? []), card]);
  const groups = [...counts.values()].sort((a, b) => b.length - a.length || b[0]!.rank - a[0]!.rank);
  const ranks = groups.map((group) => group[0]!.rank);
  const sizes = groups.map((group) => group.length).join("");
  const isFlush = cards.every((card) => card.suit === cards[0]!.suit);
  const isWheel = ranks.join() === (isShortDeck ? "12,7,6,5,4" : "12,3,2,1,0");
  const isStraight = ranks.length === 5 && (ranks[0]! - ranks[4]! === 4 || isWheel);
  const ordered = groups.flat();
  // The ace of a five-high straight plays low
  const texts = (isWheel ? [...ordered.slice(1), ordered[0]!] : ordered).map((card) => card.text);
  const best = (category: HandCategory, scored = ranks): Best => ({
    category: CATEGORIES.indexOf(category),
    strength: getStrength(CATEGORIES.indexOf(category), isShortDeck),
    ranks: scored,
    cards: texts,
  });

  if (isStraight) {
    const top = [isWheel ? ranks[1]! : ranks[0]!];
    if (!isFlush) return best("Straight", top);
    return best(top[0] === 12 ? "Royal flush" : "Straight flush", top);
  }
  if (sizes === "41") return best("Four of a kind");
  if (sizes === "32") return best("Full house");
  if (isFlush) return best("Flush");
  if (sizes === "311") return best("Three of a kind");
  if (sizes === "221") return best("Two pair");
  if (sizes === "2111") return best("One pair");
  return best("High card");
}

function compareScores(a: Best, b: Best) {
  if (a.category !== b.category) return a.strength - b.strength;
  const index = a.ranks.findIndex((rank, position) => rank !== b.ranks[position]);
  return index < 0 ? 0 : a.ranks[index]! - b.ranks[index]!;
}

function* combinations(cards: Card[], size: number): Generator<Card[]> {
  if (!size) {
    yield [];
    return;
  }
  for (let index = 0; index <= cards.length - size; index++) {
    for (const rest of combinations(cards.slice(index + 1), size - 1)) {
      yield [cards[index]!, ...rest];
    }
  }
}

export const getBestHand = (cards: string[], isShortDeck = false) =>
  [...combinations(cards.map(toCard), 5)]
    .map((five) => scoreFive(five, isShortDeck))
    .reduce((best, hand) => (compareScores(hand, best) > 0 ? hand : best));

// Omaha: exactly two of the four cards in hand and exactly three of the board
export const getBestOmahaHand = (hand: string[], board: string[]) => {
  const boards = [...combinations(board.map(toCard), 3)];
  return [...combinations(hand.map(toCard), 2)]
    .flatMap((two) => boards.map((three) => scoreFive([...two, ...three], false)))
    .reduce((best, five) => (compareScores(five, best) > 0 ? five : best));
};

const OMAHA_HAND_SIZE = 4;

const getBestOnBoard = (hand: string[], board: string[], isShortDeck = false) =>
  hand.length === OMAHA_HAND_SIZE
    ? getBestOmahaHand(hand, board)
    : getBestHand([...hand, ...board], isShortDeck);

const HAND_NAMES: Record<HandCategory, { a: string; same: string }> = {
  "High card": { a: "only a high card", same: "high card" },
  "One pair": { a: "a pair", same: "pair" },
  "Two pair": { a: "two pair", same: "two pair" },
  "Three of a kind": { a: "three of a kind", same: "three of a kind" },
  Straight: { a: "a straight", same: "straight" },
  Flush: { a: "a flush", same: "flush" },
  "Full house": { a: "a full house", same: "full house" },
  "Four of a kind": { a: "four of a kind", same: "four of a kind" },
  "Straight flush": { a: "a straight flush", same: "straight flush" },
  "Royal flush": { a: "a royal flush", same: "royal flush" },
};

function getDecidingCards(a: Best, b: Best) {
  if (a.category !== b.category) return null;
  const index = a.ranks.findIndex((rank, position) => rank !== b.ranks[position]);
  if (index < 0) return null;
  const pick = ({ cards, ranks }: Best) =>
    cards.filter((card) => RANKS.indexOf(card[0]!) === ranks[index]);
  return { a: pick(a), b: pick(b) };
}

function getReason(a: Best, b: Best) {
  const difference = compareScores(a, b);
  const [high, low] = difference >= 0 ? [a, b] : [b, a];
  const category = CATEGORIES[high.category]!;
  if (high.category !== low.category) {
    return `${category} beats ${CATEGORIES[low.category]!.toLowerCase()}.`;
  }
  const name = HAND_NAMES[category];
  if (!difference) return `Both have the same ${name.same}, down to the fifth card.`;
  const index = high.ranks.findIndex((rank, position) => rank !== low.ranks[position]);
  const ranks = `${RANK_NAMES[high.ranks[index]!]} against ${RANK_NAMES[low.ranks[index]!]}`;
  return index < MAIN_RANKS[category]
    ? `Both have ${name.a}, and the higher one wins: ${ranks}.`
    : `Both have the same ${name.same}, so the kicker decides: ${ranks}.`;
}

// Two cards each (four in Omaha) and a board of three to five, or five cards each and no board. An error as
// a string
export function comparePokerHands(
  handA: string[],
  handB: string[],
  board: string[],
  isShortDeck = false
): HandComparison | string {
  const all = [...handA, ...handB, ...board];
  const twice = all.find((card, index) => all.indexOf(card) !== index);
  if (twice) return `${twice.replace("T", "10")} is there twice.`;
  if (isShortDeck && all.some((card) => RANKS.indexOf(card[0]!) < RANKS.indexOf("6"))) {
    return "Short Deck has no cards below the six.";
  }
  if (handA.length !== handB.length) return "Both hands need the same number of cards.";
  const hasBoard = board.length >= 3 && board.length <= 5;
  const isHoldem = handA.length === 2 && hasBoard;
  const isOmaha = handA.length === OMAHA_HAND_SIZE && hasBoard && !isShortDeck;
  const isFiveCards = handA.length === 5 && !board.length;
  if (!isHoldem && !isOmaha && !isFiveCards) {
    return "Give two cards for each hand (four in Omaha) and three to five for the board, or five for each hand and no board.";
  }

  const a = getBestOnBoard(handA, board, isShortDeck);
  const b = getBestOnBoard(handB, board, isShortDeck);
  const difference = compareScores(a, b);
  return {
    winner: difference > 0 ? "a" : difference < 0 ? "b" : "split",
    a: { category: CATEGORIES[a.category]!, cards: a.cards },
    b: { category: CATEGORIES[b.category]!, cards: b.cards },
    reason: getReason(a, b),
    deciding: getDecidingCards(a, b),
    isFinal: isFiveCards || board.length === 5,
  };
}

// The two hands on a board of three to five cards; null when a card is there twice
export function replayHoldemHand(handA: string[], handB: string[], board: string[]) {
  const comparison = comparePokerHands(handA, handB, board);
  return typeof comparison === "string" ? null : comparison;
}

// Exact, from every turn and river still to come (at most 990); a split pot counts as half
export function getWinChances(handA: string[], handB: string[], board: string[]) {
  const seen = new Set([...handA, ...handB, ...board]);
  const deck = [...RANKS].flatMap((rank) => [...SUITS].map((suit) => rank + suit));
  const left = deck.filter((card) => !seen.has(card)).map(toCard);
  let runouts = 0;
  let wins = 0;
  for (const cards of combinations(left, 5 - board.length)) {
    const full = [...board, ...cards.map(({ text }) => text)];
    const difference = compareScores(
      getBestOnBoard(handA, full),
      getBestOnBoard(handB, full)
    );
    runouts++;
    wins += difference > 0 ? 1 : difference < 0 ? 0 : 0.5;
  }
  const a = Math.round((wins / runouts) * 1000) / 10;
  return { a, b: Math.round((100 - a) * 10) / 10 };
}

export {
  compareLowHands,
  getBestLowHand,
  getBestOmahaLowHand,
  type LowComparison,
  type LowGame,
  type LowHand,
} from "./low.ts";
