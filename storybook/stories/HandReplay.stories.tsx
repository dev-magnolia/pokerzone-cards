import type { Meta, StoryObj } from "@storybook/react-vite";
import "../../styles/replay.css";
import { HandReplay } from "../../src/replay/index.tsx";

const meta: Meta<typeof HandReplay> = {
  title: "Components/HandReplay",
  component: HandReplay,
  args: {
    players: [{ name: "Me", cards: "Ah As" }, { name: "My friend", cards: "8s 7s", hidden: true }],
    board: "Ad 9s 6s Ac Ts",
    notes: [
      "I deal myself a pair of aces.",
      "An ace on the flop: three of a kind.",
      "Another ace. I have all four of them.",
      "We are all-in, and I am sure that nothing can beat me.",
      "My friend turns over a straight flush.",
    ],
  },
  decorators: [(Story) => <div style={{ maxWidth: 720 }}><Story /></div>],
};
export default meta;
type S = StoryObj<typeof HandReplay>;

export const HiddenHand: S = {};
export const OpenHands: S = { args: { players: [{ name: "Aces", cards: "Ah As" }, { name: "Kings", cards: "Kd Kc" }], board: "Ks 7d 2c 9h 3s", notes: [] } };
export const SplitPot: S = { args: { players: [{ name: "Hero", cards: "Ah Kd" }, { name: "Villain", cards: "As Kc" }], board: "Qs Jd Ts 2c 3h", notes: [], startStep: 4 } };
export const Phone: S = { decorators: [(Story) => <div style={{ width: 340 }}><Story /></div>] };
