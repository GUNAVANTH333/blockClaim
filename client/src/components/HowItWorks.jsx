import { IconPointer, IconLock, IconBolt } from "./icons.jsx";
import "./Leaderboard.css";
import "./HowItWorks.css";

const STEPS = [
  { Icon: IconPointer, bg: "var(--how-blue-bg)", fg: "var(--how-blue-fg)", text: "Click any empty block to claim it" },
  { Icon: IconLock, bg: "var(--how-amber-bg)", fg: "var(--how-amber-fg)", text: "Claims are permanent" },
  { Icon: IconBolt, bg: "var(--how-green-bg)", fg: "var(--how-green-fg)", text: "Watch the board fill live" },
];

export function HowItWorks() {
  return (
    <div className="bc-card">
      <div className="bc-card-title">How it works</div>
      <div className="bc-how-list">
        {STEPS.map(({ Icon, bg, fg, text }, i) => (
          <div className="bc-how-row" key={i}>
            <div className="bc-how-icon" style={{ background: bg, color: fg }}>
              <Icon />
            </div>
            <span className="bc-how-text">{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
