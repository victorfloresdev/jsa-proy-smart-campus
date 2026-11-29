export type RolReserva = 'admin' | 'alumno';

export interface Reserva {
  id?: number;
  espacio: string;
  tipoEspacio: string;
  fecha: string;
  bloqueHorario: string;
  motivo: string;
  cantidadPersonas: number;
  estado: 'Confirmada' | 'Pendiente';
  autor: string;
  rol?: RolReserva;
}

export interface ReservaSlotSeleccionado {
  espacio: string;
  tipoEspacio: string;
  bloqueHorario: string;
}

export interface CrearReservaMultiplePayload {
  selecciones?: ReservaSlotSeleccionado[];
  espacios?: { espacio: string; tipoEspacio: string }[];
  bloquesHorarios?: string[];
  fecha: string;
  motivo: string;
  cantidadPersonas: number;
  estado: 'Confirmada' | 'Pendiente';
  autor: string;
  rol: RolReserva;
}

export interface RespuestaReservaMultiple {
  mensaje: string;
  total: number;
  reservas: Reserva[];
}

export interface EspacioCampus {
  nombre: string;
  tipo: string;
}

export const MAX_HORAS_ALUMNO_DIA = 2;

export const ESPACIOS_CAMPUS: EspacioCampus[] = [
  { nombre: 'Cubículo de Estudio B-104', tipo: 'Sala de Estudio' },
  { nombre: 'Laboratorio de Redes A-202', tipo: 'Laboratorio' },
  { nombre: 'Sala de Dibujo C-101', tipo: 'Taller' },
  { nombre: 'Losa Deportiva 1', tipo: 'Deportivo' },
  { nombre: 'Cancha B', tipo: 'Deportivo' }
];

export const BLOQUES_HORARIOS: string[] = [
  '08:00 - 10:00',
  '10:00 - 12:00',
  '12:00 - 14:00',
  '14:00 - 16:00',
  '16:00 - 18:00',
  '18:00 - 20:00'
];

export function calcularHorasBloque(bloqueHorario: string): number {
  if (!bloqueHorario) return 0;
  const partes = bloqueHorario.split('-').map((p) => p.trim());
  if (partes.length !== 2) return 0;

  const aMinutos = (hora: string): number | null => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(hora);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  };

  const inicio = aMinutos(partes[0]);
  const fin = aMinutos(partes[1]);
  if (inicio === null || fin === null || fin <= inicio) return 0;

  return (fin - inicio) / 60;
}