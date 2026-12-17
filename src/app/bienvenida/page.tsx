import Bienvenida from '@/components/inicio/Bienvenida';
import Dodecaedro from '@/components/marca/Dodecaedro';

/** C1 parcial, accesible por URL. La entrada automática corresponde a la integración de JP. */
export default function PaginaBienvenida() {
  return <main id="contenido-principal" className="min-h-dvh bg-[#F6F7F2] px-4 py-6 font-sans text-[#263D34] selection:bg-[#DCE8D5] sm:py-12">
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-6 flex items-center gap-3 px-1 text-[#35695D]">
        <Dodecaedro className="h-8 w-8" />
        <span className="text-xl font-semibold tracking-wide">Orbit</span>
      </div>
      <div className="rounded-[28px] border border-[#E3E8DE] bg-white p-5 shadow-sm sm:p-8">
        <Bienvenida />
      </div>
    </div>
  </main>;
}
