-- Exportar a Google Calendar, iPhone y Outlook (D26): enlace privado de suscripción .ics y qué incluye
ALTER TABLE "usuarios" ADD COLUMN "calendario" JSONB;
ALTER TABLE "usuarios" ADD COLUMN "calendario_token" TEXT;
CREATE UNIQUE INDEX "usuarios_calendario_token_key" ON "usuarios"("calendario_token");
