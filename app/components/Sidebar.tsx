"use client";

import type { ReactNode } from "react";

export interface NavItem {
  key: string;
  label: string;
  blurb: string;
  available: boolean;
  beta?: boolean;
  icon: ReactNode;
}

const svg = (children: ReactNode): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const icons = {
  director: svg(
    <>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M2 7l4-4M8 7l4-4M14 7l4-4" />
    </>
  ),
  image: svg(
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </>
  ),
  video: svg(
    <>
      <path d="M23 7l-7 5 7 5V7z" />
      <rect x="1" y="5" width="15" height="14" rx="2" />
    </>
  ),
  world: svg(
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20" />
    </>
  ),
  character: svg(
    <>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  audio: svg(
    <>
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <path d="M19 5a9 9 0 0 1 0 14M15.5 8.5a5 5 0 0 1 0 7" />
    </>
  ),
  plugins: svg(
    <>
      <path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0V7zM12 17v5" />
    </>
  ),
  folder: svg(
    <>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
    </>
  ),
  palette: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="8.5" cy="9.5" r="1" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="15.5" cy="9.5" r="1" />
      <path d="M12 21a4 4 0 0 0 0-8 2 2 0 0 1 0-4" />
    </>
  ),
  media: svg(
    <>
      <rect x="3" y="3" width="14" height="14" rx="2" />
      <path d="M7 21h12a2 2 0 0 0 2-2V9" />
    </>
  ),
  flow: svg(
    <>
      <circle cx="6" cy="6" r="2" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="12" r="2" />
      <path d="M8 6h4a4 4 0 0 1 4 4M8 18h4a4 4 0 0 0 4-4" />
    </>
  ),
};

export const DIRECTOR: NavItem = {
  key: "director",
  label: "Director Mode",
  blurb: "Vibe-direct a video by chatting with AI.",
  available: false,
  icon: icons.director,
};

export const TOOLS: NavItem[] = [
  {
    key: "image",
    label: "Image",
    blurb: "Generate and edit photorealistic images.",
    available: true,
    icon: icons.image,
  },
  {
    key: "video",
    label: "Video",
    blurb: "Generate video from a prompt with Gemini Omni Flash.",
    available: true,
    icon: icons.video,
  },
  {
    key: "world",
    label: "World",
    blurb: "Build consistent scenes and environments.",
    available: false,
    icon: icons.world,
  },
  {
    key: "character",
    label: "Character",
    blurb: "Create and reuse consistent characters.",
    available: false,
    icon: icons.character,
  },
  {
    key: "audio",
    label: "Audio",
    blurb: "Generate voiceover, music, and sound.",
    available: false,
    icon: icons.audio,
  },
  {
    key: "plugins",
    label: "Plugins",
    blurb: "Extend the studio with integrations.",
    available: false,
    icon: icons.plugins,
  },
];

export const ASSETS: NavItem[] = [
  {
    key: "director-projects",
    label: "Director Projects",
    blurb: "Your saved Director Mode projects.",
    available: false,
    icon: icons.folder,
  },
  {
    key: "character-world",
    label: "Character & World",
    blurb: "Reusable characters and worlds library.",
    available: false,
    icon: icons.world,
  },
  {
    key: "brand-kit",
    label: "Brand kit",
    blurb: "Logos, colors, and fonts for on-brand output.",
    available: false,
    icon: icons.palette,
  },
  {
    key: "media",
    label: "Media",
    blurb: "All your generated images, video, and audio.",
    available: false,
    icon: icons.media,
  },
  {
    key: "workflows",
    label: "Workflows",
    blurb: "Chain steps into repeatable pipelines.",
    available: false,
    beta: true,
    icon: icons.flow,
  },
];

export const ALL: NavItem[] = [DIRECTOR, ...TOOLS, ...ASSETS];

export default function Sidebar({
  active,
  onSelect,
}: {
  active: string;
  onSelect: (key: string) => void;
}) {
  const renderItem = (item: NavItem) => (
    <button
      key={item.key}
      type="button"
      className={`nav-item${active === item.key ? " active" : ""}`}
      onClick={() => onSelect(item.key)}
      aria-current={active === item.key}
    >
      <span className="nav-icon">{item.icon}</span>
      <span className="nav-label">{item.label}</span>
      {item.beta ? (
        <span className="nav-beta">Beta</span>
      ) : !item.available ? (
        <span className="nav-soon">Soon</span>
      ) : null}
    </button>
  );

  return (
    <aside className="app-sidebar">
      <div className="brand">Vodou Media Studio</div>

      <button
        type="button"
        className={`nav-item${active === "director" ? " active" : ""}`}
        onClick={() => onSelect("director")}
        aria-current={active === "director"}
      >
        <span className="nav-icon">{DIRECTOR.icon}</span>
        <span className="nav-label">Director Mode</span>
      </button>

      <nav className="nav-section">
        <p className="nav-heading">Tools</p>
        {TOOLS.map(renderItem)}
      </nav>

      <nav className="nav-section">
        <p className="nav-heading">Assets</p>
        {ASSETS.map(renderItem)}
      </nav>
    </aside>
  );
}
