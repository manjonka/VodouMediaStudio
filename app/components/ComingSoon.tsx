import type { ReactNode } from "react";

export default function ComingSoon({
  title,
  blurb,
  icon,
}: {
  title: string;
  blurb: string;
  icon: ReactNode;
}) {
  return (
    <div className="coming-soon">
      <div className="cs-icon">{icon}</div>
      <h2 className="cs-title">{title}</h2>
      <p className="cs-blurb">{blurb}</p>
      <span className="cs-badge">Coming soon</span>
    </div>
  );
}
