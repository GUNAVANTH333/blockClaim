const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function IconPencil(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L4.5 17z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}

export function IconTrophy(props) {
  return (
    <svg {...base} {...props}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 5H5a2 2 0 0 0 2 4" />
      <path d="M16 5h3a2 2 0 0 1-2 4" />
      <path d="M10 15h4v3h-4z" />
      <path d="M8 21h8" />
      <path d="M10 18h4v3h-4z" />
    </svg>
  );
}

export function IconCrown(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 8l4 3 4-6 4 6 4-3-2 10H6z" />
      <path d="M6 20h12" />
    </svg>
  );
}

export function IconPointer(props) {
  return (
    <svg {...base} {...props}>
      <path d="M8 3l10 6-4 1.5L16 15l-2.5 1.5L11 12l-3 2z" />
    </svg>
  );
}

export function IconLock(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function IconBolt(props) {
  return (
    <svg {...base} {...props}>
      <path d="M13 3L5 13h6l-1 8 8-11h-6z" />
    </svg>
  );
}

export function IconPlus(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconMinus(props) {
  return (
    <svg {...base} {...props}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function IconMaximize(props) {
  return (
    <svg {...base} {...props}>
      <path d="M9 3H4v5M15 3h5v5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}

export function IconWifiOff(props) {
  return (
    <svg {...base} {...props}>
      <path d="M2 2l20 20" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M5 12.5a10 10 0 0 1 3-2.1M19 12.5a10 10 0 0 0-3.3-2.2M2 8.5a15 15 0 0 1 4.2-2.8M12 20h.01" />
    </svg>
  );
}
