export const MAX_CUPOS_CARPOOLING = 6;

export interface Parada {
  lugar: string;
  horaAprox: string;
}

export interface RutaCarpooling {
  id?: number;
  origen: string;
  destino: string;
  fecha: string;
  hora: string;
  vehiculo: string;
  cupos: number;
  precio: number;
  contacto: string;
  conductor: string;
  pasajeros?: string[];
  paradas: Parada[];
}

export function convertirHoraAMinutos(hora: string): number | null {
  if (!hora || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hora)) {
    return null;
  }
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}
