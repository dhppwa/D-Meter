-- Apply once to the existing D1 database before deploying the updated Worker.
-- Existing rows are preserved. Rows without a Data1 mapping retain NULL keys.
ALTER TABLE water_meter ADD COLUMN data1_id INTEGER;
ALTER TABLE water_meter ADD COLUMN reading_day TEXT;
ALTER TABLE electric_meter ADD COLUMN data1_id INTEGER;
ALTER TABLE electric_meter ADD COLUMN reading_day TEXT;
CREATE UNIQUE INDEX water_meter_one_per_day ON water_meter(data1_id, reading_day) WHERE data1_id IS NOT NULL AND reading_day IS NOT NULL;
CREATE UNIQUE INDEX electric_meter_one_per_day ON electric_meter(data1_id, reading_day) WHERE data1_id IS NOT NULL AND reading_day IS NOT NULL;
