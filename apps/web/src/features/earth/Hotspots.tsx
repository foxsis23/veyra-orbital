import { Billboard } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { type Group, Vector3 } from "three";
import { EARTH_RADIUS, type Hotspot, latLonToVector3 } from "./geo";
import { createMarkerMaterial, markerPulse } from "./markers";
import { CLICK_TOLERANCE_PX } from "./pointer";
import { useDisposable } from "./useDisposable";
import { useSyncedRef } from "./useSyncedRef";

/** Markers float just above the cloud deck so clouds never hide them. */
const MARKER_ALTITUDE = EARTH_RADIUS * 1.014;
const MARKER_SIZE = 0.1;
/** Invisible hit disc, larger than the glow so markers are easy to tap. */
const HIT_SIZE = 0.14;

interface HotspotsProps {
  hotspots: readonly Hotspot[];
  onHotspot?: (id: string) => void;
  clockRef: RefObject<number>;
  /** The selected marker is drawn larger. */
  selectedId?: string | null;
}

/** Scale of the selected marker relative to the others. */
const SELECTED_SCALE = 1.7;

/** Hide markers this close to the limb (cosine of the view angle) before they slide behind it. */
const LIMB_CUTOFF = 0.08;

const markerPosition = new Vector3();
const toCamera = new Vector3();

/**
 * How squarely a point on the globe (centred at the origin) faces the camera:
 * 1 facing it, 0 on the limb, negative on the far side.
 */
function facing(object: { getWorldPosition: (target: Vector3) => Vector3 }, camera: Vector3) {
  object.getWorldPosition(markerPosition);
  toCamera.copy(camera).sub(markerPosition).normalize();
  return markerPosition.normalize().dot(toCamera);
}

/**
 * Markers skip the depth test (a flat billboard would otherwise be cut by the
 * curved surface), so far-side markers are hidden explicitly. Raycasts also
 * pass through the globe, so clicks are filtered the same way.
 */
function facesCamera(event: ThreeEvent<MouseEvent | PointerEvent>): boolean {
  return facing(event.object, event.camera.position) > LIMB_CUTOFF;
}

/** Ends of drags (rotating the globe) are not clicks. */
function isClick(event: ThreeEvent<MouseEvent>): boolean {
  return event.delta <= CLICK_TOLERANCE_PX && facesCamera(event);
}

/** Small glowing markers at lat/lon, rendered in the spinning globe frame. */
export function Hotspots({ hotspots, onHotspot, clockRef, selectedId = null }: HotspotsProps) {
  const get = useThree((state) => state.get);
  const material = useMemo(() => createMarkerMaterial({ depthTest: false, core: 1 }), []);

  useDisposable(material);
  const materialRef = useSyncedRef(material);
  const markersRef = useRef(new Map<string, Group>());

  useFrame(({ camera }) => {
    materialRef.current.uniforms.uPulse!.value = markerPulse(clockRef.current ?? 0);
    markersRef.current.forEach((marker) => {
      marker.visible = facing(marker, camera.position) > LIMB_CUTOFF;
    });
  });

  const setCursor = (cursor: string) => {
    get().gl.domElement.style.cursor = cursor;
  };

  return (
    <>
      {hotspots.map((hotspot) => (
        <group
          key={hotspot.id}
          ref={(marker) => {
            if (marker) markersRef.current.set(hotspot.id, marker);
            else markersRef.current.delete(hotspot.id);
          }}
          position={latLonToVector3(hotspot.lat, hotspot.lon, MARKER_ALTITUDE)}
          scale={hotspot.id === selectedId ? SELECTED_SCALE : 1}
        >
          <Billboard>
            <mesh material={material} scale={MARKER_SIZE} renderOrder={3}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {onHotspot && (
              <mesh
                scale={HIT_SIZE}
                onClick={(event: ThreeEvent<MouseEvent>) => {
                  if (!isClick(event)) return;
                  event.stopPropagation();
                  onHotspot(hotspot.id);
                }}
                onPointerOver={(event: ThreeEvent<PointerEvent>) => {
                  if (facesCamera(event)) setCursor("pointer");
                }}
                onPointerOut={() => setCursor("")}
              >
                <circleGeometry args={[0.5, 16]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            )}
          </Billboard>
        </group>
      ))}
    </>
  );
}
