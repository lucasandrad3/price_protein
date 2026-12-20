CREATE TABLE IF NOT EXISTS proteins (
    name_protein          TEXT PRIMARY KEY,
    sample_weight         NUMERIC NOT NULL CHECK (sample_weight > 0),
    sample_weight_protein NUMERIC NOT NULL CHECK (sample_weight_protein > 0),
    total_weight          NUMERIC NOT NULL CHECK (total_weight > 0),
    price_total           NUMERIC NOT NULL CHECK (price_total > 0),
    price_per_gram        NUMERIC NOT NULL
);