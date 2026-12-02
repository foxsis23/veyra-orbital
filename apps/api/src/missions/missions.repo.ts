import type { Pool } from "pg";
import type { CabinSlug, MissionDTO } from "@veyra/shared";

interface Row {
  id: string;
  code: string;
  departure_date: string;
  return_date: string;
  slug: CabinSlug;
  name: string;
  price_from: number;
  remaining: number;
}

const SQL = `
  SELECT m.id, m.code, m.departure_date, m.return_date,
         ct.slug, ct.name, ct.price_from,
         GREATEST(mc.capacity - COALESCE(r.cnt, 0), 0)::int AS remaining
  FROM missions m
  JOIN mission_cabins mc ON mc.mission_id = m.id
  JOIN cabin_types ct ON ct.id = mc.cabin_type_id
  LEFT JOIN (
    SELECT mission_id, cabin_type_id, COUNT(*) AS cnt
    FROM reservations GROUP BY mission_id, cabin_type_id
  ) r ON r.mission_id = m.id AND r.cabin_type_id = mc.cabin_type_id
  ORDER BY m.departure_date, m.code,
    CASE ct.slug WHEN 'ascent' THEN 1 WHEN 'orbit' THEN 2 ELSE 3 END`;

export async function listMissions(pool: Pool): Promise<MissionDTO[]> {
  const { rows } = await pool.query<Row>(SQL);
  const byId = new Map<string, MissionDTO>();
  for (const r of rows) {
    let mission = byId.get(r.id);
    if (!mission) {
      mission = {
        id: r.id,
        code: r.code,
        departureDate: r.departure_date,
        returnDate: r.return_date,
        cabins: [],
      };
      byId.set(r.id, mission);
    }
    mission.cabins.push({
      slug: r.slug,
      name: r.name,
      priceFrom: Number(r.price_from),
      remaining: r.remaining,
    });
  }
  return [...byId.values()];
}

export interface MissionSummary {
  id: string;
  code: string;
  departureDate: string;
}

export async function findMissionById(pool: Pool, id: string): Promise<MissionSummary | null> {
  const { rows } = await pool.query<{ id: string; code: string; departure_date: string }>(
    "SELECT id, code, departure_date FROM missions WHERE id = $1",
    [id],
  );
  const row = rows[0];
  return row ? { id: row.id, code: row.code, departureDate: row.departure_date } : null;
}
