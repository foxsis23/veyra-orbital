import { Billboard } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { AdditiveBlending, Color, type Group, Matrix4, ShaderMaterial, Vector3 } from "three";
import { EARTH_RADIUS } from "./geo";
import { hiddenBehindSphere } from "./orbit";
import { createMarkerMaterial, markerPulse } from "./markers";
import { CLICK_TOLERANCE_PX } from "./pointer";
import { STATION_INCLINATION_RAD, type StationConfig } from "./presets";
import { glowFragmentShader, glowVertexShader } from "./shaders";
import { useDisposable } from "./useDisposable";
import { useSyncedRef } from "./useSyncedRef";

const HULL = { color: "#d8d2c8", metalness: 0.35, roughness: 0.45 } as const;
const PANEL = { color: "#1a1f2b", metalness: 0.7, roughness: 0.3 } as const;
const RADIATOR = { color: "#f2efe9", metalness: 0.1, roughness: 0.7 } as const;
const GLINT_COLOR = new Color("#fff3dd");

/** Solar wing x-offsets along the truss (each side carries a wing fore and aft). */
const WING_X = [-0.46, -0.34, 0.34, 0.46] as const;
const WING_Z = [-0.2, 0.2] as const;
const RADIATOR_X = [-0.17, 0.17] as const;

/** Truss, pressurised modules and solar wings from primitives, ~1 unit wide. */
export function StationModel() {
  return (
    <group>
      <mesh>
        <boxGeometry args={[1, 0.028, 0.028]} />
        <meshStandardMaterial {...HULL} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.045, 0.045, 0.56, 16]} />
        <meshStandardMaterial {...HULL} />
      </mesh>
      <mesh position={[0, 0, 0.32]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.03, 0.045, 0.1, 16]} />
        <meshStandardMaterial {...HULL} />
      </mesh>
      <mesh position={[0, -0.05, 0.08]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.035, 0.035, 0.2, 16]} />
        <meshStandardMaterial {...HULL} />
      </mesh>
      {WING_X.flatMap((x) =>
        WING_Z.map((z) => (
          <mesh key={`${x}:${z}`} position={[x, 0, z]}>
            <boxGeometry args={[0.09, 0.004, 0.36]} />
            <meshStandardMaterial {...PANEL} />
          </mesh>
        )),
      )}
      {RADIATOR_X.map((x) => (
        <mesh key={x} position={[x, 0.04, 0]} rotation-z={Math.PI / 2}>
          <boxGeometry args={[0.07, 0.003, 0.14]} />
          <meshStandardMaterial {...RADIATOR} />
        </mesh>
      ))}
    </group>
  );
}

interface StationProps {
  config: StationConfig;
  sunDirection: Vector3;
  clockRef: RefObject<number>;
  /** Makes the station clickable and rings it with a hotspot marker (Orbit Explorer). */
  onSelect?: () => void;
  /** Draws the ring larger while the station is the selected hotspot. */
  selected?: boolean;
}

/** Ring marker around the station, world units: clear of the hull at explorer scale. */
const RING_SIZE = 0.16;
const RING_SELECTED_SCALE = 1.35;

/** Invisible hit sphere around the station, in model units (the model is ~1 wide): easy to tap. */
const HIT_RADIUS = 2.5;

const hitWorld = new Vector3();

/** A click on the station, unless it was the end of a drag or the station is behind the globe. */
function isStationClick(event: ThreeEvent<MouseEvent | PointerEvent>): boolean {
  if (event.delta > CLICK_TOLERANCE_PX) return false;
  event.eventObject.getWorldPosition(hitWorld);
  const { x, y, z } = event.camera.position;
  return !hiddenBehindSphere(hitWorld.toArray(), [x, y, z], EARTH_RADIUS);
}

const ORBIT_NORMAL = new Vector3(0, 1, 0);

/* Per-frame scratch objects (no allocation in the render loop; one scene is mounted at a time). */
const radial = new Vector3();
const velocity = new Vector3();
const basis = new Matrix4();
const world = new Vector3();
const offAxis = new Vector3();

/**
 * The station on a circular orbit inclined 51.6° to the equator. It flies
 * ISS-style (truss across-track, modules along the velocity vector) and shows a
 * small glint while in sunlight, dimming in the Earth's shadow.
 */
export function Station({
  config,
  sunDirection,
  clockRef,
  onSelect,
  selected = false,
}: StationProps) {
  const get = useThree((state) => state.get);
  const setCursor = (cursor: string) => {
    get().gl.domElement.style.cursor = cursor;
  };
  const bodyRef = useRef<Group>(null);
  const glintRef = useRef<Group>(null);
  const glintMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uColor: { value: GLINT_COLOR },
          uOpacity: { value: 0 },
          uCore: { value: 0.12 },
        },
      }),
    [],
  );

  const ringMaterial = useMemo(() => createMarkerMaterial({ depthTest: true, core: 0 }), []);

  useDisposable(glintMaterial, ringMaterial);
  const glintMaterialRef = useSyncedRef(glintMaterial);
  const ringMaterialRef = useSyncedRef(ringMaterial);

  useFrame(() => {
    const body = bodyRef.current;
    if (!body) return;
    const t = clockRef.current ?? 0;
    const angle = config.phase + (t / config.periodSeconds) * Math.PI * 2;
    radial.set(Math.cos(angle), 0, -Math.sin(angle));
    velocity.crossVectors(ORBIT_NORMAL, radial);
    basis.makeBasis(ORBIT_NORMAL, radial, velocity);
    body.position.copy(radial).multiplyScalar(config.orbitRadius);
    body.quaternion.setFromRotationMatrix(basis);
    glintRef.current?.position.copy(body.position);

    // Earth's shadow is a cylinder of radius 1 behind the planet.
    body.getWorldPosition(world);
    const along = world.dot(sunDirection);
    const distanceFromAxis = offAxis.copy(world).addScaledVector(sunDirection, -along).length();
    const sunlit = along > 0 || distanceFromAxis > EARTH_RADIUS ? 1 : 0;
    const twinkle = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.9), 4);
    glintMaterialRef.current.uniforms.uOpacity!.value = sunlit * twinkle;
    ringMaterialRef.current.uniforms.uPulse!.value = markerPulse(t);
  });

  return (
    <group rotation-y={config.ascendingNode}>
      <group rotation-x={STATION_INCLINATION_RAD}>
        <group ref={bodyRef} scale={config.scale}>
          <StationModel />
          {onSelect && (
            <mesh
              onClick={(event: ThreeEvent<MouseEvent>) => {
                if (!isStationClick(event)) return;
                event.stopPropagation();
                onSelect();
              }}
              onPointerOver={(event: ThreeEvent<PointerEvent>) => {
                event.stopPropagation();
                if (isStationClick(event)) setCursor("pointer");
              }}
              onPointerOut={() => setCursor("")}
            >
              <sphereGeometry args={[HIT_RADIUS, 12, 8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}
        </group>
        <group ref={glintRef}>
          <Billboard>
            <mesh material={glintMaterial} scale={config.scale * 1.6}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {onSelect && (
              <mesh
                material={ringMaterial}
                scale={RING_SIZE * (selected ? RING_SELECTED_SCALE : 1)}
                renderOrder={3}
              >
                <planeGeometry args={[1, 1]} />
              </mesh>
            )}
          </Billboard>
        </group>
      </group>
    </group>
  );
}
