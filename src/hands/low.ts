/**
 * The games where the low hand wins: Badugi, deuce-to-seven, ace-to-five (Razz) and the low half of the
 * eight-or-better games. Cards in the letter form, "Ah".
 */
const RANKS = "A23456789TJQK";
const RANKS_ACE_HIGH = "23456789TJQKA";

export type LowGame = "badugi" | "2-7" | "a-5" | "8-or-better";

// The lower the better: `value` is compared from its first number on. ranks: of the cards that count, the
// highest first, ace-low (0 is the ace) but in 2-7, where 12 is the ace
export type LowHand = { name: string; value: number[]; ranks: number[]; cards: string[] };

export type LowComparison = {
  winner: "a" | "b" | "split";
  a: LowHand | null;
  b: LowHand | null;
  reason: string;
  // The cards of the first rank that differs
  deciding: { a: string[]; b: string[] } | null;
};

const NAMES: Record<string, string> = {
  A: "ace",
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  T: "ten",
  J: "jack",
  Q: "queen",
  K: "king",
};
const SIZES = ["", "One card", "Two cards", "Three cards", "Badugi"];
// By how many cards share a rank: nothing, a pair, two pair ...
const PAIRINGS = ["11111", "2111", "221", "311", "32", "41"];
const PAIRING_NAMES = ["", "", "Two pair", "Three of a kind", "Full house", "Four of a kind"];
// Deuce-to-seven turns the usual ranking upside down
const DEUCE_NAMES = [
  "",
  "",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
];

const orderOf = (game: LowGame) => (game === "2-7" ? RANKS_ACE_HIGH : RANKS);
const nameOf = (rank: number, game: LowGame) => NAMES[orderOf(game)[rank]!]!;
const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const pluralize = (name: string) => (name === "six" ? "sixes" : `${name}s`);

function* combinations<T>(items: T[], size: number): Generator<T[]> {
  if (!size) {
    yield [];
    return;
  }
  for (let index = 0; index <= items.length - size; index++) {
    for (const rest of combinations(items.slice(index + 1), size - 1)) yield [items[index]!, ...rest];
  }
}

const compareValues = (a: number[], b: number[]) => {
  const index = a.findIndex((item, place) => item !== b[place]);
  return index < 0 ? 0 : a[index]! - (b[index] ?? -1);
};

const byRank = (order: string) => (a: string, b: string) =>
  order.indexOf(b[0]!) - order.indexOf(a[0]!);

// The most cards of different ranks and suits, then the lowest of them
function getBadugi(cards: string[]): LowHand {
  let best: LowHand | null = null;
  for (let size = Math.min(cards.length, 4); size && !best; size--) {
    for (const group of combinations(cards, size)) {
      const isBadugi =
        new Set(group.map((card) => card[0])).size === size &&
        new Set(group.map((card) => card[1])).size === size;
      if (!isBadugi) continue;
      const playing = [...group].sort(byRank(RANKS));
      const ranks = playing.map((card) => RANKS.indexOf(card[0]!));
      const value = [4 - size, ...ranks];
      if (best && compareValues(value, best.value) >= 0) continue;
      const name = `${SIZES[size]}, ${nameOf(ranks[0]!, "badugi")}-high`;
      best = { name, value, ranks, cards: playing };
    }
  }
  return best!;
}

function getFive(cards: string[], game: LowGame): LowHand {
  const order = orderOf(game);
  const counts = new Map<number, string[]>();
  for (const card of cards) {
    const rank = order.indexOf(card[0]!);
    counts.set(rank, [...(counts.get(rank) ?? []), card]);
  }
  const groups = [...counts].sort(([a, x], [b, y]) => y.length - x.length || b - a);
  const ranks = groups.map(([rank]) => rank);
  const pairing = PAIRINGS.indexOf(groups.map(([, group]) => group.length).join(""));
  let kind = pairing;
  let names = PAIRING_NAMES;
  if (game === "2-7") {
    // The ace is always high: A-5-4-3-2 is no straight
    const isStraight = !pairing && ranks[0]! - ranks[4]! === 4;
    const isFlush = cards.every((card) => card[1] === cards[0]![1]);
    kind = [0, 1, 2, 3, 6, 7][pairing]!;
    if (isStraight || isFlush) kind = isStraight && isFlush ? 8 : isFlush ? 5 : 4;
    names = DEUCE_NAMES;
  }
  const top = nameOf(ranks[0]!, game);
  const isWheel = game !== "2-7" && !pairing && ranks[0] === RANKS.indexOf("5");
  const name = isWheel
    ? "Wheel"
    : kind === 0
      ? `${capitalize(top)} low`
      : kind === 1
        ? `Pair of ${pluralize(top)}`
        : names[kind]!;
  return { name, value: [kind, ...ranks], ranks, cards: groups.flatMap(([, group]) => group) };
}

const getLowest = (hands: Iterable<LowHand>) => {
  let best: LowHand | null = null;
  for (const hand of hands) if (!best || compareValues(hand.value, best.value) < 0) best = hand;
  return best;
};

const isEightOrBetter = ({ value, ranks }: LowHand) =>
  value[0] === 0 && ranks[0]! <= RANKS.indexOf("8");

/**
 * The best low hand of the cards: up to four in Badugi, five to seven in the others. Null only in
 * eight-or-better, when there is no low.
 */
export function getBestLowHand(cards: string[], game: LowGame): LowHand | null {
  if (game === "badugi") return getBadugi(cards);
  const best = getLowest([...combinations(cards, 5)].map((five) => getFive(five, game)));
  return game === "8-or-better" && best && !isEightOrBetter(best) ? null : best;
}

/** The low half in Omaha Hi-Lo: exactly two cards of the hand and three of the board, or null. */
export function getBestOmahaLowHand(hand: string[], board: string[]): LowHand | null {
  const boards = [...combinations(board, 3)];
  const best = getLowest(
    [...combinations(hand, 2)].flatMap((two) =>
      boards.map((three) => getFive([...two, ...three], "8-or-better"))
    )
  );
  return best && isEightOrBetter(best) ? best : null;
}

function getLowReason(a: LowHand, b: LowHand, game: LowGame) {
  const difference = compareValues(a.value, b.value);
  if (!difference) return "Both have the same hand, card by card.";
  const [low, high] = difference < 0 ? [a, b] : [b, a];
  if (low.value[0] !== high.value[0]) {
    if (game !== "badugi") return `${low.name} beats ${high.name.toLowerCase()}.`;
    const count = (hand: LowHand) => NAMES[RANKS[hand.cards.length - 1]!]!;
    const words = [count(low), count(high)].map((word) => (word === "ace" ? "one" : word));
    return `${capitalize(words[0]!)} cards beat ${words[1]}, however low they are.`;
  }
  const index = low.ranks.findIndex((rank, place) => rank !== high.ranks[place]);
  const ranks = `${nameOf(low.ranks[index]!, game)} against ${nameOf(high.ranks[index]!, game)}`;
  if (low.value[0] && game !== "badugi") {
    return index ? `The same ${low.name.toLowerCase()}, so the next card decides: ${ranks}.` : `The lower one wins: ${ranks}.`;
  }
  return index
    ? `${index > 1 ? "The top cards are" : "The top card is"} the same, so the ${["", "second", "third", "fourth", "fifth"][index]} one decides: ${ranks}.`
    : `The lower top card wins: ${ranks}.`;
}

/** Which of two hands wins in a low game. In Omaha Hi-Lo give `getBestOmahaLowHand` of each instead of cards. */
export function compareLowHands(
  handA: string[] | LowHand | null,
  handB: string[] | LowHand | null,
  game: LowGame
): LowComparison {
  const [a, b] = [handA, handB].map((hand) =>
    Array.isArray(hand) ? getBestLowHand(hand, game) : hand
  ) as [LowHand | null, LowHand | null];
  if (!a || !b) {
    const reason = a || b ? "Only one hand has a low." : "There is no low.";
    return { winner: a ? "a" : b ? "b" : "split", a, b, reason, deciding: null };
  }
  const difference = compareValues(a.value, b.value);
  const index = a.ranks.findIndex((rank, place) => rank !== b.ranks[place]);
  const order = orderOf(game);
  const pick = (hand: LowHand) =>
    hand.cards.filter((card) => order.indexOf(card[0]!) === hand.ranks[index]);
  return {
    winner: difference < 0 ? "a" : difference > 0 ? "b" : "split",
    a,
    b,
    reason: getLowReason(a, b, game),
    deciding: a.value[0] === b.value[0] && index >= 0 ? { a: pick(a), b: pick(b) } : null,
  };
}
