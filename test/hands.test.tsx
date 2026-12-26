import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { cardHtml } from "../src/dom/index.ts";
import { comparePokerHands, getBestHand, getBestOmahaHand, getWinChances, parseCardList, type HandComparison } from "../src/hands/index.ts";
import { getHandReplay, HandReplay } from "../src/replay/index.tsx";

const list = (text: string) => parseCardList(text)!;
const compare = (a: string, b: string, board = "", isShortDeck = false) =>
  comparePokerHands(list(a), list(b), list(board), isShortDeck) as HandComparison;

test("hands: the winner, the reason and the deciding cards", () => {
  assert.equal(compare("Ah As", "8s 7s", "Ad 9s 6s Ac Ts").winner, "b");
  const kicker = compare("Ah Kd", "As Qc", "Ad 9s 6h 3c 2s");
  assert.equal(kicker.winner, "a");
  assert.deepEqual(kicker.deciding, { a: ["Kd"], b: ["Qc"] });
  assert.match(kicker.reason, /kicker decides: king against queen/);
  assert.equal(compare("Ah Kd", "As Kc", "Qs Jd Ts 2c 3h").winner, "split");
  assert.equal(compare("Ah 2h 3h 4h 5s", "6h 2c 3c 4c 5c").winner, "b");
  assert.equal(getBestHand(list("As Ks Qs Js 10s")).category, 9);
});

test("hands: Short Deck, twice the same card, not a card", () => {
  const flush = "Ah Kh 9h 8h 6h";
  const fullHouse = "Qs Qd Qc 7s 7d";
  assert.equal(compare(flush, fullHouse).winner, "b");
  assert.equal(compare(flush, fullHouse, "", true).winner, "a");
  assert.equal(typeof comparePokerHands(list("Ah As"), list("Ah Kd"), list("2c 3c 4c")), "string");
  assert.equal(parseCardList("Ah <b>"), null);
});

test("hands: exact chances add up to 100", () => {
  const { a, b } = getWinChances(list("Ah As"), list("8s 7s"), list("Ad 9s 6s"));
  assert.ok(a > 50 && Math.abs(a + b - 100) < 0.01);
});

test("hands: Omaha plays exactly two cards of the hand and three of the board", () => {
  const omaha = (hand: string, board: string) => getBestOmahaHand(list(hand), list(board)).cards;
  // One heart in hand and four on the board: no flush, the pair of kings stays
  assert.deepEqual(omaha("Ah Kd Qs 3c", "Kh 9h 6h 2h Jc").slice(0, 2).sort(), ["Kd", "Kh"]);
  // Four aces in hand play as two, and a full house on the board as three of it
  assert.equal(compare("Ah As Ac Ad", "Kd Qd 7s 6s", "Kh Qs 2c 3d 8h").b.category, "Two pair");
  assert.equal(compare("Ah Qs 5d 4c", "Jd Th 8s 6c", "Kh Ks Kd 7s 7d").a.category, "Three of a kind");
  // One ten does not make the straight of the board; two cards do
  const straight = compare("Ts 2c 3d 4h", "Tc Jd Kd Kc", "9h 8d 7s 6c Ah");
  assert.equal(straight.winner, "b");
  assert.equal(straight.b.category, "Straight");
  assert.equal(straight.a.category, "High card");
  assert.equal(typeof comparePokerHands(list("Ah As Kd Kc"), list("Qh Qs"), list("2c 3c 4c")), "string");
  const { a, b } = getWinChances(list("As Ah Kd Qc"), list("Js Th 7d 6c"), list("9s 8h 2d"));
  assert.ok(Math.abs(a + b - 100) < 0.01 && b > 50);
});

test("cards: 10 for T, and the compact faces", () => {
  assert.match(cardHtml("Th", { ten: "10" }), /<b class="rk rk--ten">10<\/b>/);
  assert.match(cardHtml("Qh", { face: "wide" }), /class="pzc pzc--wide" data-s="heart" data-rank="Q"/);
  assert.match(cardHtml("Qh", { face: "compact" }), /class="pzc pzc--compact" data-s="heart" style/);
});

test("replay: the next street waits face down", () => {
  const count = (startStep: number) => {
    const html = renderToStaticMarkup(
      <HandReplay players={[{ name: "Hero", cards: "Ah Kd" }, { name: "Villain", cards: "Qs Qc" }]} board="2c 7d 9s Jh 3c" startStep={startStep} />
    );
    const cards = html.slice(html.indexOf("pzr-board")).split("<li").slice(1, 6);
    return [cards.filter((card) => card.includes("is-out")).length, cards.filter((card) => card.includes("is-open")).length];
  };
  assert.deepEqual([1, 2, 3, 4].map(count), [[4, 3], [5, 4], [5, 5], [5, 5]]);
});

test("replay: the server markup, a split pot and a hand it cannot play", () => {
  const board = "Qs Jd Ts 2c 3h";
  const html = renderToStaticMarkup(
    <HandReplay players={[{ name: "Hero", cards: "Ah Kd" }, { name: "Villain", cards: "As Kc" }]} board={board} startStep={4} />
  );
  assert.equal((html.match(/class="pzr-appear"> splits</g) ?? []).length, 2);
  assert.ok(!/wins/.test(html));
  assert.equal(getHandReplay({ players: [{ name: "Hero", cards: "Ah Kd" }, { name: "Villain", cards: "As Kc" }], board })?.isSplit, true);
  assert.equal(renderToStaticMarkup(<HandReplay players={[{ name: "A", cards: "Ah Kd" }, { name: "B", cards: "Ah Kc" }]} board={board} />), "");
});
