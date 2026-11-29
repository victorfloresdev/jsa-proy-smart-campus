import { Request, Response } from 'express';
import { getDb, saveDb, MAX_CUPOS_RUTA, Parada, RutaCarpooling } from '../models/carpooling.model';

export function convertirHoraAMinutos(hora: string): number {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

export function validarOrdenParadas(
  horaSalida: string,
  paradas: any[]
): { valido: boolean; mensaje?: string } {
  const regexHora = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const horaSalidaMin = convertirHoraAMinutos(horaSalida);
  let horaAnteriorMin = horaSalidaMin;

  for (let i = 0; i < paradas.length; i++) {
    const p = paradas[i];
    if (!p?.lugar || typeof p.lugar !== 'string' || p.lugar.trim().length < 2) {
      return { valido: false, mensaje: 'Cada parada debe tener un lugar válido (mínimo 2 caracteres)' };
    }
    if (!p?.horaAprox || typeof p.horaAprox !== 'string' || !regexHora.test(p.horaAprox)) {
      return { valido: false, mensaje: 'Cada parada debe tener una hora aproximada válida (HH:MM)' };
    }

    const horaActualMin = convertirHoraAMinutos(p.horaAprox);
    if (horaActualMin <= horaSalidaMin) {
      return {
        valido: false,
        mensaje: `La hora aproximada de la parada #${i + 1} debe ser mayor a la hora de salida (${horaSalida})`
      };
    }
    if (i > 0 && horaActualMin <= horaAnteriorMin) {
      return {
        valido: false,
        mensaje: `La hora aproximada de la parada #${i + 1} debe ser mayor a la de la parada #${i}`
      };
    }
    horaAnteriorMin = horaActualMin;
  }

  return { valido: true };
}

export function validarRuta(datos: any): { valido: boolean; mensaje?: string } {
  if (!datos.origen || typeof datos.origen !== 'string' || datos.origen.trim().length < 3) {
    return { valido: false, mensaje: 'El origen es obligatorio y debe tener al menos 3 caracteres' };
  }
  if (!datos.destino || typeof datos.destino !== 'string' || datos.destino.trim().length < 3) {
    return { valido: false, mensaje: 'El destino es obligatorio y debe tener al menos 3 caracteres' };
  }
  if (!datos.fecha || !/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha)) {
    return { valido: false, mensaje: 'La fecha es obligatoria y debe tener formato YYYY-MM-DD' };
  }
  if (!datos.hora || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(datos.hora)) {
    return { valido: false, mensaje: 'La hora es obligatoria y debe tener formato HH:MM (00:00 a 23:59)' };
  }
  const fechaHoraRuta = new Date(`${datos.fecha}T${datos.hora}:00`);
  if (isNaN(fechaHoraRuta.getTime()) || fechaHoraRuta < new Date()) {
    return { valido: false, mensaje: 'La fecha y hora de salida deben ser posteriores al momento actual' };
  }
  if (!datos.vehiculo || typeof datos.vehiculo !== 'string' || datos.vehiculo.trim().length < 3) {
    return { valido: false, mensaje: 'El vehículo es obligatorio (mínimo 3 caracteres)' };
  }
  const cupos = Number(datos.cupos);
  if (isNaN(cupos) || cupos < 0 || cupos > MAX_CUPOS_RUTA) {
    return { valido: false, mensaje: `Los cupos deben ser un número entre 0 y ${MAX_CUPOS_RUTA}` };
  }
  const precio = Number(datos.precio);
  if (isNaN(precio) || precio < 0) {
    return { valido: false, mensaje: 'El precio debe ser un número mayor o igual a 0' };
  }
  if (!datos.contacto || !/^9\d{8}$/.test(datos.contacto)) {
    return { valido: false, mensaje: 'El contacto debe ser un celular de 9 dígitos que inicie con 9' };
  }
  if (!datos.conductor) {
    return { valido: false, mensaje: 'El conductor es obligatorio' };
  }
  if (datos.paradas !== undefined && !Array.isArray(datos.paradas)) {
    return { valido: false, mensaje: 'Las paradas deben ser una lista' };
  }
  const validacionParadas = validarOrdenParadas(datos.hora, datos.paradas || []);
  if (!validacionParadas.valido) {
    return validacionParadas;
  }
  return { valido: true };
}

// 1. GET /rutas
export const listarRutas = (req: Request, res: Response) => {
  const rutas = getDb().rutas || [];
  res.status(200).json(rutas);
};

// 2. GET /rutas/:id
export const obtenerRutaPorId = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const rutas = getDb().rutas || [];
  const ruta = (rutas).find((r: RutaCarpooling) => r.id === id);

  if (!ruta) {
    return res.status(404).json({ mensaje: 'Ruta no encontrada' });
  }

  res.status(200).json(ruta);
};

// 3. POST /rutas
export const crearRuta = (req: Request, res: Response) => {
  const validacion = validarRuta(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ mensaje: validacion.mensaje });
  }

  const db = getDb();
  if (!db.rutas) db.rutas = [];

  const nuevoId = db.rutas.length > 0 ? Math.max(...db.rutas.map((r: RutaCarpooling) => r.id || 0)) + 1 : 1;

  const paradasLimpias: Parada[] = Array.isArray(req.body.paradas)
    ? req.body.paradas.map((p: any) => ({
        lugar: p.lugar.trim(),
        horaAprox: p.horaAprox
      }))
    : [];

  const nuevaRuta: RutaCarpooling = {
    id: nuevoId,
    origen: req.body.origen.trim(),
    destino: req.body.destino.trim(),
    fecha: req.body.fecha,
    hora: req.body.hora,
    vehiculo: req.body.vehiculo.trim(),
    cupos: Number(req.body.cupos),
    precio: Number(req.body.precio),
    contacto: req.body.contacto.trim(),
    conductor: req.body.conductor.trim(),
    pasajeros: [],
    paradas: paradasLimpias
  };

  db.rutas.push(nuevaRuta);
  saveDb(db);

  res.status(201).json(nuevaRuta);
};

// 4. PUT /rutas/:id
export const actualizarRuta = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const validacion = validarRuta(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ mensaje: validacion.mensaje });
  }

  const db = getDb();
  const index = (db.rutas || []).findIndex((r: RutaCarpooling) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Ruta no encontrada' });
  }

  const paradasLimpias: Parada[] = Array.isArray(req.body.paradas)
    ? req.body.paradas.map((p: any) => ({
        lugar: p.lugar.trim(),
        horaAprox: p.horaAprox
      }))
    : [];

  const rutaActualizada: RutaCarpooling = {
    id,
    origen: req.body.origen.trim(),
    destino: req.body.destino.trim(),
    fecha: req.body.fecha,
    hora: req.body.hora,
    vehiculo: req.body.vehiculo.trim(),
    cupos: Number(req.body.cupos),
    precio: Number(req.body.precio),
    contacto: req.body.contacto.trim(),
    conductor: req.body.conductor.trim(),
    pasajeros: db.rutas[index].pasajeros || [],
    paradas: paradasLimpias
  };

  db.rutas[index] = rutaActualizada;
  saveDb(db);

  res.status(200).json(rutaActualizada);
};

// 5. PATCH /rutas/:id (Para reservar asiento o actualizar cupos)
export const parchearRuta = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = getDb();
  const index = (db.rutas || []).findIndex((r: RutaCarpooling) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Ruta no encontrada' });
  }

  const ruta = db.rutas[index];

  // Si se solicita reservar, se valida pasajero único y se descuenta 1 cupo
  if (req.body.reservar === true) {
    const pasajero = typeof req.body.pasajero === 'string' ? req.body.pasajero.trim() : '';
    if (!pasajero) {
      return res.status(400).json({ mensaje: 'Debe indicar el nombre del pasajero para reservar' });
    }
    if (ruta.conductor === pasajero) {
      return res.status(400).json({ mensaje: 'El conductor no puede reservar su propia ruta' });
    }
    if (!Array.isArray(ruta.pasajeros)) {
      ruta.pasajeros = [];
    }
    if (ruta.pasajeros.includes(pasajero)) {
      return res.status(400).json({ mensaje: 'Ya reservaste un asiento en esta ruta' });
    }
    if (ruta.cupos <= 0) {
      return res.status(400).json({ mensaje: 'No hay cupos disponibles' });
    }
    ruta.cupos -= 1;
    ruta.pasajeros.push(pasajero);
  } else if (req.body.cupos !== undefined) {
    const nuevosCupos = Number(req.body.cupos);
    if (isNaN(nuevosCupos) || nuevosCupos < 0 || nuevosCupos > MAX_CUPOS_RUTA) {
      return res.status(400).json({ mensaje: `Los cupos deben ser un número entre 0 y ${MAX_CUPOS_RUTA}` });
    }
    ruta.cupos = nuevosCupos;
  }

  db.rutas[index] = ruta;
  saveDb(db);

  res.status(200).json(ruta);
};

// 6. DELETE /rutas/:id
export const eliminarRuta = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = getDb();
  const index = (db.rutas || []).findIndex((r: RutaCarpooling) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Ruta no encontrada' });
  }

  const [eliminada] = db.rutas.splice(index, 1);
  saveDb(db);

  res.status(200).json(eliminada);
};
