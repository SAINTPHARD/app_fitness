-- Baseline das bases preexistentes é a V12. Repara campos introduzidos na V11
-- que ainda possam faltar e completa a pose das fotos antigas.
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS torax DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS quadril DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS pescoco DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS braco_direito DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS braco_esquerdo DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS perna_direita DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS perna_esquerda DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS panturrilha_direita DOUBLE PRECISION;
ALTER TABLE evolucao_medidas ADD COLUMN IF NOT EXISTS panturrilha_esquerda DOUBLE PRECISION;

ALTER TABLE evolucao_fotos ADD COLUMN IF NOT EXISTS pose VARCHAR(20);
ALTER TABLE evolucao_fotos ADD COLUMN IF NOT EXISTS descricao VARCHAR(500);
ALTER TABLE evolucao_fotos ADD COLUMN IF NOT EXISTS tipo_conteudo VARCHAR(50);

UPDATE evolucao_fotos
SET pose = 'FRENTE'
WHERE pose IS NULL;

ALTER TABLE evolucao_fotos ALTER COLUMN pose SET NOT NULL;
