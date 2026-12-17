-- Preguntas iniciales (D29), Orbit para profesionales (D30) y foto de perfil (D31)
ALTER TABLE "usuarios" ADD COLUMN "modo" TEXT NOT NULL DEFAULT 'estudiante';
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_modo_check" CHECK ("modo" IN ('estudiante', 'profesional'));
ALTER TABLE "usuarios" ADD COLUMN "respuestas_inicio" JSONB;
ALTER TABLE "usuarios" ADD COLUMN "inicio_listo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "usuarios" ADD COLUMN "foto_url" TEXT;

-- Quien ya usa Orbit (tiene materias, clases o actividades) no ve las preguntas: su ritmo no se toca.
-- Las cuentas vacías (como la de prueba del docente) sí las ven al entrar.
UPDATE "usuarios" u SET "inicio_listo" = true
WHERE EXISTS (SELECT 1 FROM "materias" m WHERE m."usuario_id" = u."id")
   OR EXISTS (SELECT 1 FROM "eventos_fijos" e WHERE e."usuario_id" = u."id")
   OR EXISTS (SELECT 1 FROM "tareas" t WHERE t."usuario_id" = u."id");
