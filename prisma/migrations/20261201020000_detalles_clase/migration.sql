-- Detalles de la clase (D28). Solo agrega: una columna en eventos_fijos y una tabla nueva.

-- Notas para TODAS las clases de ese horario (docente, temas del curso, qué llevar siempre): [{ categoria, texto }]
ALTER TABLE "eventos_fijos" ADD COLUMN "notas" JSONB;

-- Una clase en un día concreto: notas de ese día, otra aula, o "no hay clase" (libera ese tiempo para estudiar)
CREATE TABLE "sesiones_clase" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "evento_fijo_id" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "notas" JSONB,
    "ubicacion" TEXT,
    "sin_clase" BOOLEAN NOT NULL DEFAULT false,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modificado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesiones_clase_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sesiones_clase_evento_fijo_id_fecha_key" ON "sesiones_clase"("evento_fijo_id", "fecha");
CREATE INDEX "sesiones_clase_usuario_id_fecha_idx" ON "sesiones_clase"("usuario_id", "fecha");
ALTER TABLE "sesiones_clase" ADD CONSTRAINT "sesiones_clase_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sesiones_clase" ADD CONSTRAINT "sesiones_clase_evento_fijo_id_fkey" FOREIGN KEY ("evento_fijo_id") REFERENCES "eventos_fijos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Nadie la lee desde la API pública de Supabase (solo el backend con Prisma, que no pasa por RLS)
ALTER TABLE "sesiones_clase" ENABLE ROW LEVEL SECURITY;
