CREATE TABLE missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  departure_date date NOT NULL,
  return_date date NOT NULL CHECK (return_date > departure_date)
);

CREATE TABLE cabin_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug IN ('ascent', 'orbit', 'zenith')),
  name text NOT NULL,
  price_from integer NOT NULL CHECK (price_from > 0),
  max_guests integer NOT NULL DEFAULT 2 CHECK (max_guests BETWEEN 1 AND 2)
);

CREATE TABLE mission_cabins (
  mission_id uuid NOT NULL REFERENCES missions (id),
  cabin_type_id uuid NOT NULL REFERENCES cabin_types (id),
  capacity integer NOT NULL CHECK (capacity >= 0),
  PRIMARY KEY (mission_id, cabin_type_id)
);

CREATE TABLE reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  mission_id uuid NOT NULL REFERENCES missions (id),
  cabin_type_id uuid NOT NULL REFERENCES cabin_types (id),
  lead_email text NOT NULL,
  lead_phone text NOT NULL,
  lead_country char(2) NOT NULL,
  notes text,
  consent boolean NOT NULL CHECK (consent),
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reservations_mission_cabin_idx ON reservations (mission_id, cabin_type_id);

CREATE TABLE reservation_guests (
  reservation_id uuid NOT NULL REFERENCES reservations (id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 2),
  full_name text NOT NULL,
  date_of_birth date NOT NULL,
  PRIMARY KEY (reservation_id, position),
  UNIQUE (reservation_id, position)
);
