-- Importar calendarios .ics (D27): las tareas también recuerdan su UID externo, para no duplicar al volver a importar
ALTER TABLE "tareas" ADD COLUMN "uid_externo" TEXT;
CREATE UNIQUE INDEX "tareas_usuario_id_uid_externo_key" ON "tareas"("usuario_id", "uid_externo");
