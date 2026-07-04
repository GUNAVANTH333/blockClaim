import { IconTrophy, IconCrown } from "./icons.jsx";
import "./Leaderboard.css";

export function Leaderboard({ entries, myId }) {
  const maxCount = entries.length > 0 ? entries[0].count : 1;

  return (
    <div className="bc-card">
      <div className="bc-card-title">
        <IconTrophy className="bc-title-icon bc-title-icon-amber" />
        Leaderboard
      </div>

      {entries.length === 0 ? (
        <p className="bc-empty-hint">No claims yet — click a block to get on the board!</p>
      ) : (
        <div className="bc-lb-list">
          {entries.map((entry, i) => (
            <div key={entry.id} className={"bc-lb-row" + (entry.id === myId ? " bc-lb-row-me" : "")}>
              <span className="bc-lb-rank">{i + 1}</span>
              {i === 0 ? <IconCrown className="bc-lb-crown" /> : <span className="bc-lb-rank-spacer" />}
              <span className="bc-lb-dot" style={{ background: entry.color }} />
              <span className="bc-lb-name">{entry.name}</span>
              <div className="bc-lb-bar-wrap">
                <div
                  className="bc-lb-bar"
                  style={{
                    width: `${Math.max(8, Math.round((entry.count / maxCount) * 52))}px`,
                    background: entry.color,
                  }}
                />
                <span className="bc-lb-count">{entry.count}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
