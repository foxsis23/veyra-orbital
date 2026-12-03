/*
 * GLSL for the Earth, cloud and atmosphere materials. Colour textures are
 * sampled as linear (three decodes SRGBColorSpace textures on fetch); output
 * goes through three's tone mapping + colour-space chunks.
 */

const SURFACE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPositionW;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionW = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** Shared lighting helpers: soft terminator and twilight band. */
const LIGHTING = /* glsl */ `
  // Wrapped Lambert so light rolls past the terminator a little, like real scattering.
  float wrapLight(float nDotL, float wrap) {
    return clamp((nDotL + wrap) / (1.0 + wrap), 0.0, 1.0);
  }

  // 1 at the terminator, fading out a few degrees either side.
  float twilightBand(float nDotL, float width) {
    return exp(-(nDotL * nDotL) / width);
  }
`;

export const earthVertexShader = SURFACE_VERTEX;

export const earthFragmentShader = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform vec3 uSunDirection;
  uniform vec3 uCityColor;
  uniform vec3 uTwilightColor;
  uniform vec3 uRimColor;
  uniform float uCloudOffset;
  uniform float uExposure;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPositionW;

  ${LIGHTING}

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vPositionW);
    vec3 l = normalize(uSunDirection);
    float nDotL = dot(n, l);
    float nDotV = max(dot(n, v), 0.0);

    vec4 daySample = texture2D(uDay, vUv);
    // Alpha encodes the ocean mask: land 1.0, ocean 0.5.
    float ocean = clamp((1.0 - daySample.a) * 2.0, 0.0, 1.0);

    float light = wrapLight(nDotL, 0.08);
    float twilight = twilightBand(nDotL, 0.008) * smoothstep(-0.1, 0.03, nDotL);

    // Cloud shadows: darken the ground under the (separately drifting) cloud layer.
    float cloud = texture2D(uClouds, vUv + vec2(uCloudOffset, 0.0)).r;
    float shadow = 1.0 - 0.38 * smoothstep(0.2, 0.9, cloud);

    // Blue Marble's bathymetry shading reads too bright from orbit: deepen open water.
    vec3 albedo = daySample.rgb * mix(1.0, 0.72, ocean);
    vec3 day = albedo * light * shadow;
    day *= mix(vec3(1.0), uTwilightColor, twilight * 0.2);

    // Sun glint on water: a tight core and a broad sheen.
    vec3 h = normalize(l + v);
    float nDotH = max(dot(n, h), 0.0);
    float glint = pow(nDotH, 700.0) * 0.55 + pow(nDotH, 70.0) * 0.06;
    day += vec3(1.0, 0.9, 0.76) * glint * ocean * shadow * smoothstep(0.0, 0.25, nDotL);

    // City lights fade in through dusk; clouds diffuse them.
    // Threshold away the dim halo around each city so clusters stay crisp, and fade
    // them towards the limb, where grazing angles would smear them into streaks.
    float lights = smoothstep(0.06, 0.75, texture2D(uNight, vUv).r);
    float night = 1.0 - smoothstep(-0.2, 0.05, nDotL);
    float limbFade = smoothstep(0.04, 0.45, nDotV);
    vec3 city = uCityColor * lights * night * limbFade * (1.0 - 0.6 * smoothstep(0.2, 0.9, cloud));

    // Atmospheric haze toward the limb on the lit side.
    float rim = pow(1.0 - nDotV, 3.0);
    vec3 haze = uRimColor * rim * smoothstep(-0.2, 0.5, nDotL);
    haze += uTwilightColor * rim * twilight * 0.15;

    vec3 color = (day + haze) * uExposure + city;
    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const cloudsVertexShader = SURFACE_VERTEX;

export const cloudsFragmentShader = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSunDirection;
  uniform vec3 uTwilightColor;
  uniform float uCloudOffset;
  uniform float uExposure;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPositionW;

  ${LIGHTING}

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 l = normalize(uSunDirection);
    float nDotL = dot(n, l);

    float density = texture2D(uClouds, vUv + vec2(uCloudOffset, 0.0)).r;
    float alpha = smoothstep(0.14, 0.92, density);

    float light = wrapLight(nDotL, 0.18);
    float twilight = twilightBand(nDotL, 0.012) * smoothstep(-0.12, 0.04, nDotL);
    vec3 color = vec3(1.0) * light * mix(vec3(1.0), uTwilightColor, twilight * 0.6) * uExposure;

    // Night-side clouds stay faintly opaque so they veil the city lights.
    alpha *= mix(0.3, 0.92, smoothstep(-0.25, 0.15, nDotL));
    gl_FragColor = vec4(color, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vPositionW;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/*
 * Back-side shell. For each view ray we take its closest approach to the
 * planet centre: the glow falls off exponentially with that altitude (a
 * fresnel-like rim that stays thin and resolution-independent), is lit by the
 * sun at that point and warms near the terminator.
 */
export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uCenter;
  uniform float uPlanetRadius;
  uniform float uScaleHeight;
  uniform vec3 uDayColor;
  uniform vec3 uTwilightColor;
  uniform float uIntensity;

  varying vec3 vPositionW;

  ${LIGHTING}

  void main() {
    vec3 rayDir = normalize(vPositionW - cameraPosition);
    float t = max(dot(uCenter - cameraPosition, rayDir), 0.0);
    vec3 closest = cameraPosition + rayDir * t;
    float altitude = max(length(closest - uCenter) - uPlanetRadius, 0.0) / uPlanetRadius;

    // A bright, thin lower layer and a faint, taller haze above it.
    float density = exp(-altitude / uScaleHeight) + 0.18 * exp(-altitude / (uScaleHeight * 3.5));
    vec3 l = normalize(uSunDirection);
    vec3 up = normalize(closest - uCenter);
    float sunHeight = dot(up, l);
    float lit = smoothstep(-0.45, 0.2, sunHeight);

    // Forward scattering: the limb brightens and warms only where it faces the sun.
    float mu = max(dot(rayDir, l), 0.0);
    float forward = pow(mu, 14.0);
    float warm = forward * twilightBand(sunHeight, 0.06);

    vec3 color = mix(uDayColor, uTwilightColor, clamp(warm * 1.8, 0.0, 1.0));
    float intensity = density * lit * (0.8 + 2.6 * forward) * uIntensity;
    // Premultiplied for additive blending (see Atmosphere.tsx).
    gl_FragColor = vec4(color * intensity, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Camera-facing soft disc used for hotspot markers and the station glint. */
export const glowVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const glowFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uCore;
  varying vec2 vUv;

  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float halo = pow(max(1.0 - d, 0.0), 2.5);
    float core = smoothstep(uCore, uCore * 0.6, d);
    float a = clamp(halo * 0.7 + core, 0.0, 1.0) * uOpacity;
    gl_FragColor = vec4(uColor, a);

    #include <colorspace_fragment>
  }
`;

/** Hotspot marker: a bright core inside a thin ring that breathes outward. */
export const markerFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uCore;
  varying vec2 vUv;

  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float core = smoothstep(0.26, 0.16, d) * uCore;
    float ringRadius = mix(0.5, 0.86, uPulse);
    float ring = smoothstep(0.07, 0.0, abs(d - ringRadius)) * (1.0 - uPulse * 0.8);
    float halo = pow(max(1.0 - d, 0.0), 3.0) * 0.35;
    float a = clamp(core + ring * 0.8 + halo, 0.0, 1.0) * uOpacity;
    vec3 color = mix(uColor, vec3(1.0), core * 0.6);
    gl_FragColor = vec4(color, a);

    #include <colorspace_fragment>
  }
`;
