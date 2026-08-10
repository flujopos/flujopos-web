-- Agrega la columna email a leads (para bases ya creadas antes de este cambio)
ALTER TABLE leads ADD COLUMN email TEXT;
