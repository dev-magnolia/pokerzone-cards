/**
 * @pokerzon/cards/replay: a Hold'em hand of two players to click through, preflop to showdown, with the made
 * hands and the exact chances. Styles: `@pokerzon/cards/styles.css` and `@pokerzon/cards/replay.css`.
 * It renders on the server too: the browser gets the drawn cards and the player, not the card shapes.
 */
import type { BackVariant, CardInput, CardsInput, CompactFace, Deck, Face, Ten } from "../core/types.ts";
import { toCards } from "../core/parse.ts";
import { cardKey } from "../core/format.ts";
import { getWinChances, replayHoldemHand } from "../hands/index.ts";
import { backNode, cardNode } from "../markup/cards.ts";
import { toReact } from "../react/to-react.tsx";
import { ReplayPlayer, type ReplayLabels, type ReplayPlayerProps } from "./player.tsx";

export type { ReplayLabels, ReplayPlayerProps };

const STEPS = ["Preflop", "Flop", "Turn", "River", "Showdown"] as const;
const BOARD_SIZES = [0, 3, 4, 5, 5];

export interface HandReplayProps {
  /** Two players with two cards each. `hidden`: face down until the showdown. */
  players: readonly { name: string; cards: CardsInput; hidden?: boolean }[];
  /** Five cards: flop, turn, river. */
  board: CardsInput;
  /** A text for each step, Preflop first. */
  notes?: readonly (string | undefined)[];
  /** The step it opens on, 0 (Preflop, default) to 4 (Showdown). */
  startStep?: number;
  labels?: Partial<ReplayLabels>;
  face?: Face | CompactFace;
  ten?: Ten;
  back?: BackVariant;
  deck?: Deck;
  className?: string;
}

/**
 * What `ReplayPlayer` (`@pokerzon/cards/replay/player`) needs, for a site that loads the player on demand.
 * `null` when it is not a hand of two players with a full board, or when a card is there twice.
 */
export function getHandReplay({
  players, board, notes = [], startStep = 0, labels, face, ten, back, deck, className,
}: HandReplayProps): ReplayPlayerProps | null {
  const [first, second] = players.map(({ cards }) => toCards(cards));
  const boardCards = toCards(board);
  if (players.length !== 2 || first?.length !== 2 || second?.length !== 2 || boardCards.length !== 5) return null;
  if ([...first, ...second, ...boardCards].some(({ rank, suit }) => !rank || !suit)) return null;

  const a = first.map(cardKey);
  const b = second.map(cardKey);
  const table = boardCards.map(cardKey);
  const result = replayHoldemHand(a, b, table);
  if (!result) return null;

  const streets = BOARD_SIZES.map((size) => (size ? replayHoldemHand(a, b, table.slice(0, size)) : null));
  const chances = BOARD_SIZES.map((size) => (size ? getWinChances(a, b, table.slice(0, size)) : null));
  const winning = [...(result.winner !== "b" ? result.a.cards : []), ...(result.winner !== "a" ? result.b.cards : [])];
  const draw = (card: CardInput) => ({
    face: toReact(cardNode(card, { face, ten, deck, surface: "dark" })),
    back: toReact(backNode({ variant: back, surface: "dark" })),
  });

  return {
    className,
    labels,
    isSplit: result.winner === "split",
    startStep,
    steps: STEPS.map((label, i) => ({ label, note: notes[i] })),
    players: players.map(({ name, hidden }, i) => {
      const side = i ? "b" : "a";
      return {
        name,
        isHidden: hidden,
        cards: (i ? second : first).map(draw),
        isWinner: result.winner === side || result.winner === "split",
        hands: streets.map((street) => street?.[side].category ?? null),
        chances: chances.map((street) => street?.[side] ?? null),
      };
    }),
    board: boardCards.map((card, i) => ({ ...draw(card), isInWinningHand: winning.includes(table[i]!) })),
  };
}

/** The replay, or nothing for a hand it cannot play (`getHandReplay`). */
export function HandReplay(props: HandReplayProps) {
  const replay = getHandReplay(props);
  return replay && <ReplayPlayer {...replay} />;
}
