'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Modo } from '@/lib/usuarios/modo';
import { mensajeError } from '@/components/pwa/errorRed';

/**
 * Cambia el modo (D30): PATCH /api/perfil { modo } y router.refresh(), para que el layout vuelva a leerlo
 * y todas las pantallas cambien de palabras a la vez. Los datos no se tocan: se puede volver cuando quiera.
 * Sirve en Perfil («Orbit para profesionales») y en /bienvenida («Prefiero Orbit para…»).
 */
export function useCambiarModo() {
  const router = useRouter();
  const [cambiando, establecerCambiando] = useState(false);
  const [error, establecerError] = useState<string | null>(null);

  async function cambiar(modo: Modo): Promise<boolean> {
    establecerCambiando(true);
    establecerError(null);
    try {
      const respuesta = await fetch('/api/perfil', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modo }),
      });
      const datos: { error?: string } | null = await respuesta.json().catch(() => null);
      if (!respuesta.ok) throw new Error(datos?.error ?? 'No se pudo cambiar el modo.');
      router.refresh();
      return true;
    } catch (e) {
      establecerError(mensajeError(e, 'No se pudo cambiar el modo. Inténtalo de nuevo.'));
      return false;
    } finally {
      establecerCambiando(false);
    }
  }

  return { cambiar, cambiando, error };
}
