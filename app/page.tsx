"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Sidebar, { ALL } from "./components/Sidebar";
import ImageStudio from "./components/ImageStudio";
import VideoStudio from "./components/VideoStudio";
import ComingSoon from "./components/ComingSoon";
import DirectorMode from "./components/DirectorMode";
import DirectorProjects from "./components/DirectorProjects";
import CharacterWorldAssets from "./components/CharacterWorldAssets";
import BrandKit from "./components/BrandKit";
import ToolLanding, { type LandingConfig } from "./components/ToolLanding";
import CreateWorldModal from "./components/CreateWorldModal";
import ChooseWorldModal from "./components/ChooseWorldModal";
import CreateCharacterModal from "./components/CreateCharacterModal";
import CharacterLibrary from "./components/CharacterLibrary";
import WorldPanel from "./components/WorldPanel";
import WorldLibrary from "./components/WorldLibrary";
import { useWorlds, type World } from "./components/WorldContext";
import CastInScene from "./components/CastInScene";
import AudioStudio from "./components/AudioStudio";
import MediaGallery from "./components/MediaGallery";

// three.js viewer is browser-only; keep it out of the server bundle.
const WorldViewer = dynamic(() => import("./components/WorldViewer"), {
  ssr: false,
});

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

/** Derive a short, friendly world name from its prompt. */
function worldNameFromPrompt(prompt: string): string {
  const words = prompt.trim().split(/\s+/).slice(0, 5).join(" ");
  const name = words.length > 42 ? `${words.slice(0, 42)}…` : words;
  return name || "Untitled world";
}

export default function Home() {
  const [active, setActive] = useState("image");
  // A project id to auto-open in Director Mode, set from the Projects gallery.
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [worldModalOpen, setWorldModalOpen] = useState(false);
  const [chooseWorldOpen, setChooseWorldOpen] = useState(false);
  const [charModalOpen, setCharModalOpen] = useState(false);
  // Which World sub-tool fills the main workspace: the landing placeholder or
  // the Cast in Scene workspace.
  const [worldTool, setWorldTool] = useState<"home" | "cast">("home");
  // Create World (Blockade Labs Skybox) generation state.
  const [worldBusy, setWorldBusy] = useState(false);
  const [worldError, setWorldError] = useState<string | null>(null);
  const [worldResult, setWorldResult] = useState<{
    imageUrl: string;
    prompt: string;
  } | null>(null);
  const { addWorld } = useWorlds();
  const current = ALL.find((t) => t.key === active) ?? ALL[0];

  const handleGenerateWorld = async (prompt: string) => {
    setWorldModalOpen(false);
    setWorldTool("home");
    setWorldBusy(true);
    setWorldError(null);
    setWorldResult(null);
    try {
      const res = await fetch("/api/world", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      const finalPrompt = data.prompt ?? prompt;
      setWorldResult({ imageUrl: data.imageUrl, prompt: finalPrompt });
      // Save to the reusable world library.
      addWorld({
        name: worldNameFromPrompt(finalPrompt),
        imageUrl: data.imageUrl,
        thumbUrl: data.thumbUrl,
        prompt: finalPrompt,
      });
    } catch (e) {
      setWorldError(e instanceof Error ? e.message : String(e));
    } finally {
      setWorldBusy(false);
    }
  };

  let view;
  if (active === "image") {
    view = <ImageStudio />;
  } else if (active === "video") {
    view = <VideoStudio />;
  } else if (active === "director") {
    view = (
      <DirectorMode
        openProjectId={openProjectId}
        onProjectOpened={() => setOpenProjectId(null)}
      />
    );
  } else if (active === "director-projects") {
    view = (
      <DirectorProjects
        onOpen={(id) => {
          setOpenProjectId(id);
          setActive("director");
        }}
        onNew={() => setActive("director")}
      />
    );
  } else if (active === "character-world") {
    view = (
      <CharacterWorldAssets
        onOpenWorld={(w) => {
          setWorldTool("home");
          setWorldResult({ imageUrl: w.imageUrl, prompt: w.prompt ?? w.name });
          setActive("world");
        }}
        onNewCharacter={() => {
          setActive("character");
          setCharModalOpen(true);
        }}
        onNewWorld={() => {
          setActive("world");
          setWorldModalOpen(true);
        }}
      />
    );
  } else if (active === "brand-kit") {
    view = <BrandKit />;
  } else if (active === "audio") {
    view = <AudioStudio />;
  } else if (active === "media") {
    view = <MediaGallery />;
  } else if (active === "world") {
    // The World landing renders in a secondary panel beside the sidebar (see
    // the layout below); the main area holds the world workspace + modals.
    view = (
      <>
        {worldTool === "cast" ? (
          <CastInScene />
        ) : worldBusy ? (
          <div className="world-workspace">
            <div className="ww-empty">
              <span className="spinner spinner-lg" />
              <p className="ww-title">Generating your world…</p>
              <p className="ww-sub">
                Rendering a 360° panorama — this can take up to a minute.
              </p>
            </div>
          </div>
        ) : (
          <div className="world-home">
            {worldResult ? (
              <div className="world-result">
                <div className="world-result-head">
                  <p className="ww-title">Your world</p>
                  <p className="ww-sub">{worldResult.prompt}</p>
                </div>
                <WorldViewer src={worldResult.imageUrl} />
                <p className="world-pano-note">
                  Drag to look around · 360° panorama. Open full size for the raw
                  equirectangular image.
                </p>
                <div className="world-result-actions">
                  <a
                    className="btn"
                    href={worldResult.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open full size
                  </a>
                  <button className="btn" onClick={() => setWorldModalOpen(true)}>
                    Create another
                  </button>
                </div>
              </div>
            ) : (
              <div className="world-empty">
                {worldError && <p className="error">{worldError}</p>}
                <p className="ww-title">Your world workspace</p>
                <p className="ww-sub">
                  Create a world, open the 3D World Cam, or cast a character into
                  a scene. Your saved worlds appear below.
                </p>
              </div>
            )}
            <WorldLibrary
              onOpen={(w: World) =>
                setWorldResult({
                  imageUrl: w.imageUrl,
                  prompt: w.prompt ?? w.name,
                })
              }
            />
          </div>
        )}
        {worldModalOpen && (
          <CreateWorldModal
            onClose={() => setWorldModalOpen(false)}
            onGenerate={handleGenerateWorld}
          />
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
  );
}
