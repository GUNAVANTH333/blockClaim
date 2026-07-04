import { useEffect, useRef, useState } from "react";
import { IconPencil, IconWifiOff } from "./icons.jsx";
import "./Header.css";

const LOGO_COLORS = ["#FF6B5E", "#F5A623", "#34C77B", "#7B6BFF"];
const MAX_NAME_LENGTH = 20;

export function Header({ online, claimedCount, totalBlocks, myName, myColor, connectionStatus, onRename }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(myName);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!editing) setDraft(myName);
  }, [myName, editing]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== myName) onRename(trimmed);
    setEditing(false);
  }

  function onKeyDown(e) {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") {
      setDraft(myName);
      setEditing(false);
    }
  }

  return (
    <header className="bc-header">
      <div className="bc-logo">
        <div className="bc-logo-dots">
          {LOGO_COLORS.map((c) => (
            <div key={c} style={{ background: c }} />
          ))}
        </div>
        <span className="bc-logo-text">BlockClaim</span>
      </div>

      <div className="bc-header-center">
        {connectionStatus === "reconnecting" && (
          <div className="bc-pill bc-pill-warn" role="status">
            <IconWifiOff width={14} height={14} />
            <span>Reconnecting…</span>
          </div>
        )}

        <div className="bc-pill bc-stats-pill">
          <div className="bc-online">
            <span className="bc-pulse-dot" />
            <span>{online} online</span>
          </div>
          <div className="bc-pill-divider" />
          <div className="bc-claimed-count">
            <strong>{claimedCount}</strong> / {totalBlocks} blocks claimed
          </div>
        </div>
      </div>

      <div className="bc-user-chip">
        <div className="bc-avatar" style={{ background: myColor }} />
        {editing ? (
          <input
            ref={inputRef}
            className="bc-name-input"
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
          />
        ) : (
          <span className="bc-name">{myName}</span>
        )}
        <button
          type="button"
          className="bc-edit-btn"
          aria-label="Edit your name"
          onClick={() => setEditing((v) => !v)}
        >
          <IconPencil width={15} height={15} />
        </button>
      </div>
    </header>
  );
}
