import { describe, expect, it } from "vitest";
import { latLonToVector3 } from "../geo";

function expectVec(actual: [number, number, number], expected: [number, number, number]) {
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? Number.NaN, 6));
}

describe("latLonToVector3", () => {
  // Matches three's SphereGeometry UV layout: equirectangular u=0.5 (lon 0) faces +X.
  it("puts lat 0, lon 0 on +X", () => {
    expectVec(latLonToVector3(0, 0, 1), [1, 0, 0]);
  });

  it("puts the north pole on +Y and the south pole on -Y", () => {
    expectVec(latLonToVector3(90, 0, 1), [0, 1, 0]);
    expectVec(latLonToVector3(-90, 45, 1), [0, -1, 0]);
  });

  it("puts lon 90E on -Z and lon 90W on +Z", () => {
    expectVec(latLonToVector3(0, 90, 1), [0, 0, -1]);
    expectVec(latLonToVector3(0, -90, 1), [0, 0, 1]);
  });

  it("maps both sides of the dateline to the same point", () => {
    expectVec(latLonToVector3(0, 180, 1), [-1, 0, 0]);
    expectVec(latLonToVector3(0, -180, 1), [-1, 0, 0]);
  });

  it("scales by radius and keeps every point on the sphere", () => {
    const radius = 2.5;
    const [x, y, z] = latLonToVector3(28.5, -80.6, radius);
    expect(Math.hypot(x, y, z)).toBeCloseTo(radius, 6);
    expect(y).toBeCloseTo(radius * Math.sin((28.5 * Math.PI) / 180), 6);
  });
});
