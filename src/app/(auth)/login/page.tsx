import { iniciarSesion } from '../acciones';
import PresentacionAuth from '../PresentacionAuth';
import FormularioAuth from '../FormularioAuth';

export default async function PaginaLogin({ searchParams }: {
  searchParams: Promise<{ error?: string | string[]; mensaje?: string | string[]; correo?: string | string[]; reenviar?: string | string[] }>;
}) {
  const parametros = await searchParams;
  const primero = (valor: string | string[] | undefined) => Array.isArray(valor) ? valor[0] : valor;
  const error = primero(parametros.error);
  const mensaje = primero(parametros.mensaje);
  const correo = primero(parametros.correo)?.trim();
  const reenviar = primero(parametros.reenviar) === '1';
  return <PresentacionAuth tipo="login">
    <FormularioAuth tipo="login" accion={iniciarSesion} error={error} mensaje={mensaje} correo={correo} reenviar={reenviar} />
  </PresentacionAuth>;
}
