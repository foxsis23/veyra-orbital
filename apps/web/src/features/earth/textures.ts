/** Phones and small tablets: smaller textures, lower DPR cap. */
const MOBILE_QUERY = "(max-width: 767px), (pointer: coarse)";

export function isMobileDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}

export interface EarthTextureUrls {
  day: string;
  night: string;
  clouds: string;
}

/** NASA public-domain imagery, see public/textures/CREDITS.md. */
export function earthTextureUrls(mobile: boolean): EarthTextureUrls {
  return {
    day: mobile ? "/textures/earth-day-2k.webp" : "/textures/earth-day-4k.webp",
    // Hero close-ups need 4k lights on desktop to read as city clusters, not smudges.
    night: mobile ? "/textures/earth-night-2k.webp" : "/textures/earth-night-4k.webp",
    clouds: "/textures/earth-clouds-2k.webp",
  };
}
