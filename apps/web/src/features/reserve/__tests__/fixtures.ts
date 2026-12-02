import type { CabinAvailabilityDTO, MissionDTO } from "@veyra/shared";

function cabins(remaining: Partial<Record<"ascent" | "orbit" | "zenith", number>> = {}) {
  const list: CabinAvailabilityDTO[] = [
    { slug: "ascent", name: "Ascent", priceFrom: 1_250_000, remaining: remaining.ascent ?? 50 },
    { slug: "orbit", name: "Orbit", priceFrom: 2_400_000, remaining: remaining.orbit ?? 50 },
    { slug: "zenith", name: "Zenith", priceFrom: 4_800_000, remaining: remaining.zenith ?? 50 },
  ];
  return list;
}

export const MISSION_OPEN: MissionDTO = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "VO-031",
  departureDate: "2031-01-18",
  returnDate: "2031-01-25",
  cabins: cabins(),
};

export const MISSION_NO_ORBIT: MissionDTO = {
  id: "22222222-2222-4222-8222-222222222222",
  code: "VO-032",
  departureDate: "2031-03-08",
  returnDate: "2031-03-15",
  cabins: cabins({ orbit: 0, zenith: 3 }),
};

export const MISSION_SOLD_OUT: MissionDTO = {
  id: "33333333-3333-4333-8333-333333333333",
  code: "VO-034",
  departureDate: "2031-06-14",
  returnDate: "2031-06-21",
  cabins: cabins({ ascent: 0, orbit: 0, zenith: 0 }),
};

export const MISSIONS: MissionDTO[] = [MISSION_OPEN, MISSION_NO_ORBIT, MISSION_SOLD_OUT];
