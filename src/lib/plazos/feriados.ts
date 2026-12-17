/**
 * Feriados de Bolivia para contar días hábiles (D30). Fechas ya trasladadas cuando corresponde.
 * Fuente: lista oficial del Ministerio de Trabajo (revisada en docs/feriados-bolivia.json).
 * Para agregar un año: copiar sus fechas aquí y subir HASTA. Después de HASTA solo se saltan los fines de semana.
 */
export type Feriado = { fecha: string; nombre: string; alcance: 'nacional' | 'cochabamba' };

export const FERIADOS_HASTA = '2027-12-31';

export const FERIADOS: Feriado[] = [
  { fecha: '2026-12-25', nombre: 'Navidad', alcance: 'nacional' },
  { fecha: '2027-01-01', nombre: 'Año Nuevo', alcance: 'nacional' },
  { fecha: '2027-01-22', nombre: 'Día del Estado Plurinacional', alcance: 'nacional' },
  { fecha: '2027-02-08', nombre: 'Carnaval', alcance: 'nacional' },
  { fecha: '2027-02-09', nombre: 'Carnaval', alcance: 'nacional' },
  { fecha: '2027-03-26', nombre: 'Viernes Santo', alcance: 'nacional' },
  { fecha: '2027-05-01', nombre: 'Día del Trabajo', alcance: 'nacional' },
  { fecha: '2027-05-27', nombre: 'Corpus Christi', alcance: 'nacional' },
  { fecha: '2027-06-21', nombre: 'Año Nuevo Andino Amazónico', alcance: 'nacional' },
  { fecha: '2027-08-06', nombre: 'Día de la Independencia', alcance: 'nacional' },
  { fecha: '2027-09-14', nombre: 'Aniversario de Cochabamba', alcance: 'cochabamba' },
  { fecha: '2027-11-02', nombre: 'Todos Santos', alcance: 'nacional' },
  { fecha: '2027-12-25', nombre: 'Navidad', alcance: 'nacional' },
];
