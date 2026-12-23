"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export interface ReplayCard {
  face: ReactNode;
  back: ReactNode;
}

export interface ReplayPlayerData {
  name: string;
  cards: ReplayCard[];
  /** Face down until the showdown. */
  isHidden?: boolean;
  isWinner: boolean;
  /** By step: the made hand and the chance to win, null before the flop. */
  hands: (string | null)[];
  chances: (number | null)[];
}

export interface ReplayLabels {
  /** The button of each step. */
  next: readonly string[];
  previous: string;
  wins: string;
  splits: string;
  show: string;
  hide: string;
  board: string;
}

const LABELS: ReplayLabels = {
  next: ["Show the flop", "Deal the turn", "Deal the river", "Show the cards", "Replay"],
  previous: "Previous step",
  wins: "wins",
  splits: "splits",
  show: "Show all cards",
  hide: "Hide the cards",
  board: "Board",
};

export interface ReplayPlayerProps {
  players: ReplayPlayerData[];
  board: (ReplayCard & { isInWinningHand: boolean })[];
  steps: { label: string; note?: string }[];
  isSplit?: boolean;
  startStep?: number;
  labels?: Partial<ReplayLabels>;
  className?: string;
}

const BOARD_CARDS = [0, 3, 4, 5, 5];

// In milliseconds. The flop lands as one pile on the first place, slides apart to the right and waits
// face down; the turn and the river land on their own place and turn over
const FLIP_TIME = 600;
const STREET_TIME = 1000;
const SPREAD_AFTER = 380;
const LAND_TIME = SPREAD_AFTER + 420;

const cls = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

function ReplayFlipCard({ face, back, isOpen, delay = 0 }: ReplayCard & { isOpen: boolean; delay?: number }) {
  return (
    <span className={cls("pzflip", isOpen && "is-open")}>
      <span className="pzflip-in" style={{ transitionDelay: `${delay}ms` }}>
        <span className="pzflip-back" aria-hidden={isOpen}>{back}</span>
        <span className="pzflip-face" aria-hidden={!isOpen}>{face}</span>
      </span>
    </span>
  );
}

/** The interactive part of `HandReplay`, with the cards already drawn. */
export function ReplayPlayer({ players, board, steps, isSplit, startStep = 0, labels, className }: ReplayPlayerProps) {
  const text = { ...LABELS, ...labels };
  // wasFlopOut: the flop was on the table, face down or up, before this step
  const [{ step, from, isFlopOut, wasFlopOut }, setPosition] = useState({
    step: startStep,
    from: startStep,
    isFlopOut: startStep > 0,
    wasFlopOut: startStep > 0,
  });
  const [isOpen, setIsOpen] = useState(false);
  // Until the reader does something, the button asks for a click
  const [isTouched, setIsTouched] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isShowdown = step === steps.length - 1;
  const hasHiddenCards = players.some(({ isHidden }) => isHidden);
  const areAllShown = isOpen || isShowdown || !hasHiddenCards;

  const setStep = (next: number) => {
    setIsTouched(true);
    setPosition({ step: next, from: step, isFlopOut: true, wasFlopOut: isFlopOut });
  };

  // The flop lands face down when the reader gets here; they turn it over themselves
  useEffect(() => {
    const element = ref.current;
    if (!element || isFlopOut) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (!entry?.isIntersecting) return;
        timer = window.setTimeout(() => {
          observer.disconnect();
          setPosition({ step: 0, from: 0, isFlopOut: true, wasFlopOut: false });
        }, 500);
      },
      // Lower for a block taller than the screen, as on a phone on its side
      { threshold: Math.min(0.8, (window.innerHeight / element.offsetHeight) * 0.8) }
    );
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [isFlopOut]);

  // The texts wait until the new cards are face up
  const landTime = wasFlopOut ? 0 : LAND_TIME;
  const getDealTime = (to: number) =>
    to > from ? (to - from) * STREET_TIME + (from ? 0 : landTime + FLIP_TIME - STREET_TIME) : 0;
  const dealTime = getDealTime(Math.min(step, 3));
  const revealTime = dealTime + (isShowdown && from < step ? 450 : 0);

  return (
    <div
      ref={ref}
      className={cls("pzr", isShowdown && "is-showdown", className)}
      style={{ "--pzr-reveal": `${revealTime}ms`, "--pzr-land": `${landTime}ms` } as CSSProperties}
    >
      <div className="pzr-table">
        <dl className="pzr-players">
          {players.map((player, i) => {
            const isShown = !player.isHidden || isOpen || isShowdown;
            const chance = areAllShown && !isShowdown ? player.chances[step] : null;
            return (
              <div key={i} className={cls("pzr-player", isShowdown && (player.isWinner ? "is-winner" : "is-loser"))}>
                <dt>
                  {player.name}
                  {isShowdown && player.isWinner && (
                    <span className="pzr-appear"> {isSplit ? text.splits : text.wins}</span>
                  )}
                </dt>
                <dd className="pzr-cards">
                  <span className="pzh pzh--spread">
                    {player.cards.map((card, index) => (
                      <ReplayFlipCard key={index} {...card} isOpen={isShown} delay={isShowdown && !isOpen ? dealTime : 0} />
                    ))}
                  </span>
                </dd>
                <dd className="pzr-facts">
                  {isShown && player.hands[step] && (
                    <span key={step} className="pzr-appear pzr-made">{player.hands[step]}</span>
                  )}
                  {typeof chance === "number" && (
                    <span key={`chance-${step}`} className="pzr-appear pzr-chance">{chance}%</span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <ol className="pzr-board" aria-label={text.board}>
          {board.map(({ face, back, isInWinningHand }, index) => {
            const street = Math.max(index - 1, 1);
            const isFlop = street === 1;
            const isFaceUp = index < BOARD_CARDS[step]!;
            const isOut = isFaceUp || (isFlop && isFlopOut);
            const isLanding = isFlop ? isFlopOut && !wasFlopOut : isFaceUp && street > from;
            const start = isFlop ? 0 : getDealTime(street - 1);
            const pile = isFlop ? index : 0;
            const flipDelay = isFlop ? landTime + pile * 90 : start + 480;
            return (
              <li key={index} className={cls(isOut && "is-out", isInWinningHand && "is-winning")}>
                <div
                  className="pzr-slide"
                  style={{
                    zIndex: board.length - index,
                    translate: isOut ? "0" : `calc(${-pile} * (100% + 0.25rem))`,
                    transitionDelay: `${isLanding ? start + SPREAD_AFTER : 0}ms`,
                  }}
                >
                  <div
                    className="pzr-land"
                    aria-hidden={!isOut}
                    style={{ transitionDelay: `${isLanding ? start : isShowdown ? revealTime : 0}ms` }}
                  >
                    <ReplayFlipCard face={face} back={back} isOpen={isFaceUp} delay={isFaceUp && street > from ? flipDelay : 0} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="pzr-note" aria-live={isTouched ? "polite" : "off"}>
        <span key={step} className="pzr-appear">
          <strong>{steps[step]!.label}.</strong> {steps[step]!.note}
          {isShowdown && (
            <span className="pzr-sr">
              {" "}
              {players
                .filter(({ isWinner }) => isWinner)
                .map(({ name, hands }) => `${name} ${isSplit ? text.splits : text.wins}: ${hands[step]}.`)
                .join(" ")}
            </span>
          )}
        </span>
      </p>
      <div className="pzr-controls">
        <button type="button" className="pzr-previous" aria-label={text.previous} disabled={!step} onClick={() => setStep(step - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <ol className="pzr-steps">
          {steps.map(({ label }, index) => (
            <li key={label}>
              <button
                type="button"
                aria-label={label}
                aria-current={index === step ? "step" : undefined}
                className={cls(index <= step && "is-done")}
                onClick={() => setStep(index)}
              />
            </li>
          ))}
        </ol>
        <button
          type="button"
          className={cls("pzr-next", !isTouched && isFlopOut && !startStep && "pzr-nudge")}
          onClick={() => setStep(isShowdown ? 0 : step + 1)}
        >
          {isShowdown && (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" /></svg>
          )}
          {text.next[step]}
        </button>
      </div>
      {hasHiddenCards && !isShowdown && (
        <button
          type="button"
          className="pzr-show"
          aria-pressed={isOpen}
          onClick={() => {
            setIsTouched(true);
            setIsOpen(!isOpen);
          }}
        >
          {isOpen ? text.hide : text.show}
        </button>
      )}
    </div>
  );
}
