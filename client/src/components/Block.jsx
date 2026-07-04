import { memo } from "react";

function BlockBase({ id, ownerColor, pending, myColor, popping, shaking }) {
  const claimed = ownerColor != null;

  let className = "bc-cell " + (claimed ? "bc-cell-claimed" : "bc-cell-empty");
  if (popping) className += " bc-cell-pop";
  if (shaking) className += " bc-cell-shake";

  const style = claimed
    ? { background: ownerColor }
    : pending
      ? { background: myColor, opacity: 0.45 }
      : undefined;

  // Tap-to-claim is handled by Board via elementFromPoint (see useZoomPan) —
  // this element only needs data-id for that lookup and for tooltip hover.
  return <div className={className} style={style} data-id={id} />;
}

export const Block = memo(BlockBase);
