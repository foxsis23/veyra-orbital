INSERT INTO cabin_types (slug, name, price_from, max_guests) VALUES
  ('ascent', 'Ascent', 1250000, 2),
  ('orbit', 'Orbit', 2400000, 2),
  ('zenith', 'Zenith', 4800000, 2);

INSERT INTO missions (code, departure_date, return_date)
SELECT code, dep::date, dep::date + 7
FROM (VALUES
  ('VO-031', '2031-01-18'),
  ('VO-032', '2031-03-08'),
  ('VO-033', '2031-04-26'),
  ('VO-034', '2031-06-14'),
  ('VO-035', '2031-08-02'),
  ('VO-036', '2031-09-20'),
  ('VO-037', '2031-11-08'),
  ('VO-038', '2031-12-06')
) AS v (code, dep);

-- 50 cabins per type per mission; VO-034 is deliberately sold out.
INSERT INTO mission_cabins (mission_id, cabin_type_id, capacity)
SELECT m.id, c.id, CASE WHEN m.code = 'VO-034' THEN 0 ELSE 50 END
FROM missions m CROSS JOIN cabin_types c;
