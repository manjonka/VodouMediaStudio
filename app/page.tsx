"use client";

import { useState } from "react";
import Sidebar, { ALL } from "./components/Sidebar";
import ImageStudio from "./components/ImageStudio";
import VideoStudio from "./components/VideoStudio";
import ComingSoon from "./components/ComingSoon";
import DirectorMode from "./components/DirectorMode";
import ToolLanding, { type LandingConfig } from "./components/ToolLanding";
import CreateWorldModal from "./components/CreateWorldModal";
import ChooseWorldModal from "./components/ChooseWorldModal";
import CreateCharacterModal from "./components/CreateCharacterModal";
import CharacterLibrary from "./components/CharacterLibrary";
import { CharacterProvider } from "./components/CharacterContext";
import WorldPanel from "./components/WorldPanel";
import CastInScene from "./components/CastInScene";

const WORLD_LANDING: LandingConfig = {
  createLabel: "Create World",
  sectionTitle: "World tools",
  tools: [
    {
      title: "Create World",
      description: "Create an immersive AI world from text or image.",
    },
    {
      title: "3D World Cam",
      description: "Generate a 3D world with camera controls.",
    },
    {
      title: "Cast in Scene",
      description: "Place characters into a world scene.",
    },
  ],
};

const CHARACTER_LANDING: LandingConfig = {
  createLabel: "Create Character",
  sectionTitle: "Character tools",
  tools: [
    { title: "Create Character", description: "Create a new character." },
    { title: "Character Image", description: "Create a new character image." },
    { title: "Character Video", description: "Bring characters into motion." },
    {
      title: "Talking Video",
      description: "Make them talk with lip-sync.",
      pinned: true,
    },
    {
      title: "Motion Sync",
      description: "Make them move like your reference.",
      pinned: true,
    },
  ],
};

export default function Home() {
  const [active, setActive] = useState("image");
  const [worldModalOpen, setWorldModalOpen] = useState(false);
  const [chooseWorldOpen, setChooseWorldOpen] = useState(false);
  const [charModalOpen, setCharModalOpen] = useState(false);
  // Which World sub-tool fills the main workspace: the landing placeholder or
  // the Cast in Scene workspace.
  const [worldTool, setWorldTool] = useState<"home" | "cast">("home");
  const current = ALL.find((t) => t.key === active) ?? ALL[0];

  let view;
  if (active === "image") {
    view = <ImageStudio />;
  } else if (active === "video") {
    view = <VideoStudio />;
  } else if (active === "director") {
    view = <DirectorMode />;
  } else if (active === "world") {
    // The World landing renders in a secondary panel beside the sidebar (see
    // the layout below); the main area holds the world workspace + modals.
    view = (
      <>
        {worldTool === "cast" ? (
          <CastInScene />
        ) : (
          <div className="world-workspace">
            <div className="ww-empty">
              <p className="ww-title">Your world workspace</p>
              <p className="ww-sub">
                Pick a tool on the left — create a world, open the 3D World Cam,
                or cast a character into a scene.
              </p>
            </div>
          </div>
        )}
        {worldModalOpen && (
          <CreateWorldModal onClose={() => setWorldModalOpen(false)} />
        )}
        {chooseWorldOpen && (
          <ChooseWorldModal onClose={() => setChooseWorldOpen(false)} />
        )}
      </>
    );
  } else if (active === "character") {
    view = (
      <>
        <ToolLanding
          config={CHARACTER_LANDING}
          onCreate={() => setCharModalOpen(true)}
          onToolClick={(title) => {
            if (title === "Create Character") setCharModalOpen(true);
          }}
        />
        <CharacterLibrary />
        {charModalOpen && (
          <CreateCharacterModal onClose={() => setCharModalOpen(false)} />
        )}
      </>
    );
  } else {
    view = (
      <ComingSoon
        title={current.label}
        blurb={current.blurb}
        icon={current.icon}
      />
    );
  }

  return (
    <CharacterProvider>
      <div className="app">
        <Sidebar active={active} onSelect={setActive} />
        {active === "world" && (
          <WorldPanel
            tools={WORLD_LANDING.tools}
            onCreate={() => setWorldModalOpen(true)}
            onToolClick={(title) => {
              if (title === "Create World") setWorldModalOpen(true);
              else if (title === "3D World Cam") setChooseWorldOpen(true);
              else if (title === "Cast in Scene") setWorldTool("cast");
            }}
          />
        )}
        <main className="app-main">{view}</main>
      </div>
    </CharacterProvider>
  );
}
