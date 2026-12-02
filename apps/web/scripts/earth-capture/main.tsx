/*
 * Dev-only harness for rendering the Earth posters from the real scene.
 * Served by `vite` at /scripts/earth-capture/?preset=hero&t=12 (not part of the
 * production build, whose only entry is index.html). Renders over the page
 * background (--color-space), freezes after the first textured frame and flags
 * `window.__earthReady` for scripts/capture-earth-posters.mjs.
 */
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import EarthScene from "../../src/features/earth/EarthScene";
import type { EarthPreset } from "../../src/features/earth/presets";
import { StationCloseUp } from "./StationCloseUp";
import { ViewFromOrbit } from "./ViewFromOrbit";

declare global {
  interface Window {
    __earthReady?: boolean;
  }
}

const params = new URLSearchParams(window.location.search);
const preset: EarthPreset = params.get("preset") === "explorer" ? "explorer" : "hero";
const startTime = Number(params.get("t") ?? "0") || 0;
const hotspots =
  params.get("hotspots") === "1"
    ? [
        { id: "launch", lat: 28.57, lon: -80.65, label: "Launch" },
        { id: "splashdown", lat: 30.1, lon: -87.5, label: "Splashdown" },
      ]
    : undefined;

function Capture() {
  const [frozen, setFrozen] = useState(false);
  return (
    <EarthScene
      preset={preset}
      startTime={startTime}
      hotspots={hotspots}
      active={!frozen}
      onReady={() => {
        setFrozen(params.get("live") !== "1");
        window.__earthReady = true;
      }}
    />
  );
}

const markReady = () => {
  window.__earthReady = true;
};

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      {params.get("scene") === "station" ? (
        <StationCloseUp onReady={markReady} />
      ) : params.get("scene") === "view" ? (
        <ViewFromOrbit id={params.get("view") ?? "ocean"} onReady={markReady} />
      ) : (
        <Capture />
      )}
    </StrictMode>,
  );
}
