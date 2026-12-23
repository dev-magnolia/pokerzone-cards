import { test } from "node:test";
import assert from "node:assert/strict";
import { compareLowHands, getBestLowHand, getBestOmahaLowHand, parseCardList, type LowGame } from "../src/hands/index.ts";

const list = (text: string) => parseCardList(text)!;
const name = (cards: string, game: LowGame) => getBestLowHand(list(cards), game)?.name;
const winner = (a: string, b: string, game: LowGame) => compareLowHands(list(a), list(b), game).winner;

test("badugi: the most cards of different ranks and suits, then the lowest", () => {
  assert.equal(name("As 2h 3d 4c", "badugi"), "Badugi, four-high");
  assert.equal(name("As 2h 3d 3c", "badugi"), "Three cards, three-high");
  // Two spades: the higher one steps back
  assert.deepEqual(getBestLowHand(list("As Ks 5h 7d"), "badugi")!.cards, ["7d", "5h", "As"]);
  assert.equal(name("As 2s 3s 4s", "badugi"), "One card, ace-high");
  // The worst badugi beats the best three cards
  assert.equal(winner("Ks Qh Jd Tc", "As 2h 3d 3c", "badugi"), "a");
  assert.match(compareLowHands(list("Ks Qh Jd Tc"), list("As 2h 3d 3c"), "badugi").reason, /^Four cards beat three/);
  const close = compareLowHands(list("7s 4h 2d Ac"), list("7h 4s 3d Ac"), "badugi");
  assert.equal(close.winner, "a");
  assert.deepEqual(close.deciding, { a: ["2d"], b: ["3d"] });
  assert.match(close.reason, /^The top cards are the same, so the third one decides: two against three/);
});

test("deuce-to-seven: the ace is high, straights and flushes count against you", () => {
  assert.equal(name("7h 5s 4d 3c 2h", "2-7"), "Seven low");
  assert.equal(name("6h 5s 4d 3c 2h", "2-7"), "Straight");
  assert.equal(name("As 5s 4d 3c 2h", "2-7"), "Ace low");
  assert.equal(name("9h 7h 5h 4h 2h", "2-7"), "Flush");
  assert.equal(winner("7h 5s 4d 3c 2h", "7s 6h 4c 3d 2c", "2-7"), "a");
  assert.equal(winner("2h 2s 4d 3c 5h", "Ks Qd Jc 9h 8s", "2-7"), "b");
  // Three of a kind loses to two pair, a straight to three of a kind
  assert.equal(winner("3h 3s 4d 4c 5h", "2h 2s 2d 3c 4h", "2-7"), "a");
  assert.equal(winner("6h 5s 4d 3c 2h", "2h 2s 2d 3c 4h", "2-7"), "b");
});

test("ace-to-five: the best five of seven, straights do not count, the lower pair wins", () => {
  assert.equal(name("As 2h 3d 4c 5h Ks Kd", "a-5"), "Wheel");
  assert.equal(name("8s 6h 4d 3c Ah Ks Kd", "a-5"), "Eight low");
  assert.equal(name("Ks Kh Qd Qc 2h 2s 3d", "a-5"), "Pair of twos");
  assert.equal(winner("8s 6h 4d 3c Ah Ks Kd", "8h 7d 3s 2c Ac Qs Qd", "a-5"), "a");
  assert.equal(winner("As 2h 3d 4c 5h", "Ah 2s 3c 4d 5s", "a-5"), "split");
});

test("eight or better: five ranks up to the eight, in Omaha two of the hand and three of the board", () => {
  assert.equal(getBestLowHand(list("9s 7h 4d 3c 2h Ks Kd"), "8-or-better"), null);
  const low = (hand: string, board: string) => getBestOmahaLowHand(list(hand), list(board));
  assert.equal(low("Ac 3h Kd 9s", "2c 5d 7h Ks Qd")!.name, "Seven low");
  assert.equal(low("Ac 3h Kd 9s", "2c 5d Th Ks Qd"), null);
  // The two on the board counterfeits the one in hand
  assert.equal(low("Ac 2h Kd 9s", "2c 5d 7h Ks Qd"), null);
  assert.equal(compareLowHands(low("Ac 3h Kd 9s", "2c 5d 7h Ks Qd"), low("Kh Kc Js Ts", "2c 5d 7h Ks Qd"), "8-or-better").winner, "a");
});
