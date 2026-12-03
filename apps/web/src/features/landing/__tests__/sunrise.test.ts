import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  sunsetAngle,
  STATION_ORBIT,
  sunriseCountdown,
  type SunriseOrbit,
} from "../OrbitExplorer/sunrise";

const T = STATION_ORBIT.periodSeconds;
const at = (fraction: number, orbit: SunriseOrbit = STATION_ORBIT) =>
  orbit.epochMs + fraction * T * 1000;

describe("sunsetAngle", () => {
  it("gives an ISS-like night of 30 to 40 minutes", () => {
    const nightFraction = 1 - (sunsetAngle(STATION_ORBIT) ?? Number.NaN) / Math.PI;
    const nightMinutes = (nightFraction * T) / 60;
    expect(nightMinutes).toBeGreaterThan(30);
    expect(nightMinutes).toBeLessThan(40);
  });

  it("is null when the orbit never enters the shadow (high beta angle)", () => {
    expect(sunsetAngle({ ...STATION_ORBIT, betaRad: 1.3 })).toBeNull();
  });
});

describe("sunriseCountdown", () => {
  it("counts down to the end of the shadow pass from orbital noon", () => {
    const sunset = sunsetAngle(STATION_ORBIT) ?? Number.NaN;
    const sunrise = 2 * Math.PI - sunset;
    const result = sunriseCountdown(at(0), STATION_ORBIT);
    expect(result).not.toBeNull();
    expect(result!.inShadow).toBe(false);
    expect(result!.seconds).toBeCloseTo((sunrise / (2 * Math.PI)) * T, 3);
  });

  it("is a few seconds just before sunrise, in the shadow", () => {
    const sunrise = 1 - (sunsetAngle(STATION_ORBIT) ?? 0) / (2 * Math.PI);
    const result = sunriseCountdown(at(sunrise - 5 / T), STATION_ORBIT);
    expect(result!.inShadow).toBe(true);
    expect(result!.seconds).toBeCloseTo(5, 3);
  });

  it("restarts a full orbit later just after sunrise", () => {
    const sunrise = 1 - (sunsetAngle(STATION_ORBIT) ?? 0) / (2 * Math.PI);
    const result = sunriseCountdown(at(sunrise + 1 / T), STATION_ORBIT);
    expect(result!.inShadow).toBe(false);
    expect(result!.seconds).toBeCloseTo(T - 1, 3);
  });

  it("repeats every orbit and works before the epoch", () => {
    const a = sunriseCountdown(at(0.3), STATION_ORBIT)!.seconds;
    expect(sunriseCountdown(at(2.3), STATION_ORBIT)!.seconds).toBeCloseTo(a, 3);
    expect(sunriseCountdown(at(-0.7), STATION_ORBIT)!.seconds).toBeCloseTo(a, 3);
  });

  it("returns null when there is no night on this orbit", () => {
    expect(sunriseCountdown(at(0.1), { ...STATION_ORBIT, betaRad: 1.3 })).toBeNull();
  });
});

describe("formatCountdown", () => {
  it("formats minutes and seconds, padded", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65.9)).toBe("01:05");
    expect(formatCountdown(92 * 60 + 35)).toBe("92:35");
  });
});
