-- Keep PostgreSQL column types aligned with the Double fields in Usuario.
-- Existing numeric values are preserved when converted to double precision.
ALTER TABLE usuarios
    ALTER COLUMN peso TYPE DOUBLE PRECISION USING peso::DOUBLE PRECISION,
    ALTER COLUMN altura TYPE DOUBLE PRECISION USING altura::DOUBLE PRECISION;
