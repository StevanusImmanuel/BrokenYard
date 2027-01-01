CREATE TABLE products (
  id serial PRIMARY KEY,
  name text NOT NULL,
  price_cents integer NOT NULL
);

INSERT INTO products (name, price_cents) VALUES
  ('Light bulb', 349),
  ('Instant noodles', 120),
  ('Sparkling water', 95),
  ('Batteries, pack of four', 560),
  ('Dog biscuits', 275);
