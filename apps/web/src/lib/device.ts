import { prefersReducedMotion } from "./motion";

/** Minimum logical cores before we risk the WebGL scene. */
export const MIN_CORES_FOR_3D = 4;

interface NetworkInformationLike {
  saveData?: boolean;
}

function hasWebGL2(): boolean {
  if (typeof document === "undefined" || typeof WebGL2RenderingContext === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    // Release the probe context immediately; browsers cap live contexts.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether to mount the R3F scene instead of the poster image.
 * Cheap checks first; the WebGL2 probe (creates a context) runs last.
 */
export function canRender3D(): boolean {
  if (typeof navigator === "undefined") return false;
  if (prefersReducedMotion()) return false;
  if ((navigator.hardwareConcurrency ?? 0) < MIN_CORES_FOR_3D) return false;
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (connection?.saveData === true) return false;
  return hasWebGL2();
}
