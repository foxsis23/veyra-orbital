import { useEffect } from "react";

interface Disposable {
  dispose: () => void;
}

/**
 * Frees GPU resources for objects created imperatively (materials, textures)
 * when the component unmounts or the object is replaced. Disposal only drops
 * the GPU copy: three re-uploads on next use, so StrictMode double effects and
 * remounting the scene (LazyEarth) stay safe.
 */
export function useDisposable(...objects: Disposable[]): void {
  useEffect(
    () => () => objects.forEach((object) => object.dispose()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the objects themselves are the deps
    objects,
  );
}
