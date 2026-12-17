'use client';

import { useVocabulario, type Frases } from './ProveedorVocabulario';

/** Una frase según el modo, para usarla desde componentes de servidor (p. ej. el título de /dia/nueva). */
export default function FraseModo({ k }: { k: keyof Frases }) {
  return <>{useVocabulario().f[k]}</>;
}
