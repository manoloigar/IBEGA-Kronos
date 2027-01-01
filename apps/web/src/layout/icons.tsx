import type { ReactNode } from "react";

export type IconName =
  | "clock"
  | "day"
  | "alert"
  | "more"
  | "team"
  | "board"
  | "rules"
  | "export"
  | "photo";

export function Icon({
  name,
  size = 20,
  color = "currentColor",
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const p = {
    fill: "none",
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  let body: ReactNode = null;
  if (name === "clock") {
    body = (
      <>
        <circle cx="12" cy="12" r="8.5" {...p} />
        <path d="M12 7.5V12l3 2" {...p} />
      </>
    );
  }
  if (name === "day") {
    body = (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" {...p} />
        <path d="M4 10h16M8 3v4M16 3v4" {...p} />
      </>
    );
  }
  if (name === "alert") {
    body = (
      <>
        <path d="M12 4l9 16H3z" {...p} />
        <path d="M12 10v4.5M12 17.2v.2" {...p} />
      </>
    );
  }
  if (name === "more") {
    body = (
      <>
        <circle cx="6" cy="12" r="1.6" fill={color} />
        <circle cx="12" cy="12" r="1.6" fill={color} />
        <circle cx="18" cy="12" r="1.6" fill={color} />
      </>
    );
  }
  if (name === "team") {
    body = (
      <>
        <circle cx="9" cy="9" r="3" {...p} />
        <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" {...p} />
        <circle cx="16.5" cy="9.5" r="2.4" {...p} />
        <path d="M15.5 14.2c2.6.1 4.4 1.8 5 4.8" {...p} />
      </>
    );
  }
  if (name === "board") {
    body = (
      <>
        <rect x="4" y="4" width="16" height="16" rx="2" {...p} />
        <path d="M8 15v-3M12 15V8M16 15v-5" {...p} />
      </>
    );
  }
  if (name === "rules") {
    body = (
      <>
        <path d="M6 4h9l3 3v13H6z" {...p} />
        <path d="M9 11h6M9 15h6" {...p} />
      </>
    );
  }
  if (name === "export") {
    body = (
      <>
        <path d="M12 4v10M8 10l4 4 4-4" {...p} />
        <path d="M5 18h14" {...p} />
      </>
    );
  }
  if (name === "photo") {
    body = (
      <>
        <rect x="3.5" y="6" width="17" height="13" rx="2" {...p} />
        <circle cx="12" cy="12.5" r="3.2" {...p} />
        <path d="M8 6l1.2-2h5.6L16 6" {...p} />
      </>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="icon"
    >
      {body}
    </svg>
  );
}
