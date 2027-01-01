CREATE TABLE products (
  id serial PRIMARY KEY,
  name text NOT NULL,
  price_cents integer NOT NULL,
  picture text
);

INSERT INTO products (name, price_cents, picture) VALUES
  ('Light bulb', 349, 'bulb'),
  ('Instant noodles', 120, 'noodles'),
  ('Sparkling water', 95, 'water'),
  ('Batteries', 560, 'batteries'),
  ('Dog biscuits', 275, 'biscuits'),
  ('Coffee', 690, 'coffee'),
  ('Duct tape', 425, 'tape'),
  ('Umbrella', 1150, 'umbrella');

CREATE TABLE orders (
  code text PRIMARY KEY,
  product_id integer NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  placed_at timestamptz NOT NULL DEFAULT now()
);
