import { Request, Response } from 'express';
import {
  getDb,
  saveDb,
  Reserva,
  ReservaSlotInput,
  RolReserva
} from '../models/reserva.model';

const ADMIN_AUTOR = 'Administrador (Admin)';
const MAX_HORAS_ALUMNO_POR_DIA = 2;

export function calcularHorasBloque(bloqueHorario: string): number {
  if (!bloqueHorario || typeof bloqueHorario !== 'string') return 0;
  const partes = bloqueHorario.split('-').map((p) => p.trim());
  if (partes.length !== 2) return 0;

  const parsearMinutos = (hora: string): number | null => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(hora);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  };

  const inicio = parsearMinutos(partes[0]);
  const fin = parsearMinutos(partes[1]);
  if (inicio === null || fin === null || fin <= inicio) return 0;

  return (fin - inicio) / 60;
}

function determinarRol(datos: any): RolReserva {
  if (datos?.rol === 'admin') return 'admin';
  if (typeof datos?.autor === 'string' && datos.autor.trim() === ADMIN_AUTOR) {
    return 'admin';
  }
  return 'alumno';
}

function validarCamposComunes(datos: any): { valido: boolean; mensaje?: string } {
  if (!datos?.fecha || typeof datos.fecha !== 'string') {
    return { valido: false, mensaje: 'La fecha es obligatoria' };
  }
  if (!datos?.motivo || typeof datos.motivo !== 'string' || datos.motivo.trim().length < 5) {
    return { valido: false, mensaje: 'El motivo es obligatorio (mínimo 5 caracteres)' };
  }
  const cantidadPersonas = Number(datos?.cantidadPersonas);
  if (isNaN(cantidadPersonas) || cantidadPersonas < 2 || cantidadPersonas > 10) {
    return { valido: false, mensaje: 'La cantidad de personas debe ser un número entre 2 y 10' };
  }
  if (!datos?.autor || typeof datos.autor !== 'string' || datos.autor.trim().length === 0) {
    return { valido: false, mensaje: 'El autor es obligatorio' };
  }
  return { valido: true };
}

function extraerSlots(datos: any): {
  slots: ReservaSlotInput[];
  esMultiple: boolean;
  error?: string;
} {
  const slots: ReservaSlotInput[] = [];
  const vistos = new Set<string>();

  const agregarSlot = (espacio: any, tipoEspacio: any, bloqueHorario: any): string | null => {
    if (!espacio || typeof espacio !== 'string' || espacio.trim().length < 3) {
      return 'El espacio es obligatorio (mínimo 3 caracteres)';
    }
    if (!tipoEspacio || typeof tipoEspacio !== 'string' || tipoEspacio.trim().length === 0) {
      return 'El tipo de espacio es obligatorio';
    }
    if (!bloqueHorario || typeof bloqueHorario !== 'string' || calcularHorasBloque(bloqueHorario) <= 0) {
      return 'El bloque horario es obligatorio y debe tener formato válido (ej. 08:00 - 10:00)';
    }
    const slotLimpio: ReservaSlotInput = {
      espacio: espacio.trim(),
      tipoEspacio: tipoEspacio.trim(),
      bloqueHorario: bloqueHorario.trim()
    };
    const clave = `${slotLimpio.espacio}|${slotLimpio.bloqueHorario}`;
    if (!vistos.has(clave)) {
      vistos.add(clave);
      slots.push(slotLimpio);
    }
    return null;
  };

  if (Array.isArray(datos?.selecciones) && datos.selecciones.length > 0) {
    for (const sel of datos.selecciones) {
      const err = agregarSlot(sel?.espacio, sel?.tipoEspacio, sel?.bloqueHorario);
      if (err) return { slots: [], esMultiple: true, error: err };
    }
    return { slots, esMultiple: true };
  }

  if (Array.isArray(datos?.espacios) || Array.isArray(datos?.bloquesHorarios)) {
    const espacios = Array.isArray(datos.espacios) ? datos.espacios : [];
    const bloques = Array.isArray(datos.bloquesHorarios) ? datos.bloquesHorarios : [];
    if (espacios.length === 0 || bloques.length === 0) {
      return {
        slots: [],
        esMultiple: true,
        error: 'Debes seleccionar al menos un espacio y un bloque horario'
      };
    }
    for (const esp of espacios) {
      for (const bloque of bloques) {
        const err = agregarSlot(esp?.espacio ?? esp?.nombre, esp?.tipoEspacio ?? esp?.tipo, bloque);
        if (err) return { slots: [], esMultiple: true, error: err };
      }
    }
    return { slots, esMultiple: true };
  }

  const err = agregarSlot(datos?.espacio, datos?.tipoEspacio, datos?.bloqueHorario);
  if (err) return { slots: [], esMultiple: false, error: err };
  return { slots, esMultiple: false };
}

export function validarReserva(datos: any): { valido: boolean; mensaje?: string } {
  const comunes = validarCamposComunes(datos);
  if (!comunes.valido) return comunes;

  const { error } = extraerSlots(datos);
  if (error) return { valido: false, mensaje: error };

  return { valido: true };
}

// 1. GET /reservas
export const listarReservas = (req: Request, res: Response) => {
  const reservas = getDb().reservas || [];
  res.status(200).json(reservas);
};

// 2. GET /reservas/:id
export const obtenerReservaPorId = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const reservas = getDb().reservas || [];
  const reserva = reservas.find((r: Reserva) => r.id === id);

  if (!reserva) {
    return res.status(404).json({ mensaje: 'Reserva no encontrada' });
  }

  res.status(200).json(reserva);
};

// 3. POST /reservas
export const crearReserva = (req: Request, res: Response) => {
  const comunes = validarCamposComunes(req.body);
  if (!comunes.valido) {
    return res.status(400).json({ mensaje: comunes.mensaje });
  }

  const { slots, esMultiple, error } = extraerSlots(req.body);
  if (error || slots.length === 0) {
    return res.status(400).json({ mensaje: error || 'Debes indicar al menos un espacio y horario' });
  }

  const rol = determinarRol(req.body);
  const autor = req.body.autor.trim();
  const fecha = req.body.fecha;

  const db = getDb();
  if (!db.reservas) db.reservas = [];
  const existentes: Reserva[] = db.reservas;

  // Validar conflictos de disponibilidad de espacio
  const conflictosEspacio = slots.filter((slot) =>
    existentes.some(
      (r) =>
        r.espacio === slot.espacio &&
        r.fecha === fecha &&
        r.bloqueHorario === slot.bloqueHorario
    )
  );
  if (conflictosEspacio.length > 0) {
    const detalle = conflictosEspacio
      .map((c) => `${c.espacio} (${c.bloqueHorario})`)
      .join(', ');
    return res.status(409).json({
      mensaje: `Los siguientes espacios ya se encuentran reservados en esa fecha y horario: ${detalle}`
    });
  }

  // Reglas estrictas para alumno
  if (rol !== 'admin') {
    const espaciosUnicos = new Set(slots.map((s) => s.espacio));
    if (espaciosUnicos.size > 1 || slots.length > 1) {
      return res.status(400).json({
        mensaje: 'Un alumno solo puede reservar un ambiente y un bloque a la vez.'
      });
    }

    const slotUnico = slots[0];
    const conflictoAgendaAlumno = existentes.some(
      (r) =>
        r.autor === autor &&
        r.fecha === fecha &&
        r.bloqueHorario === slotUnico.bloqueHorario
    );
    if (conflictoAgendaAlumno) {
      return res.status(400).json({
        mensaje: 'Ya tienes una reserva en ese mismo horario. Un alumno solo puede reservar un ambiente a la vez.'
      });
    }

    const horasExistentes = existentes
      .filter((r) => r.autor === autor && r.fecha === fecha)
      .reduce((total, r) => total + calcularHorasBloque(r.bloqueHorario), 0);
    const horasNuevas = slots.reduce(
      (total, s) => total + calcularHorasBloque(s.bloqueHorario),
      0
    );

    if (horasExistentes + horasNuevas > MAX_HORAS_ALUMNO_POR_DIA) {
      return res.status(400).json({
        mensaje: `Un alumno no puede reservar más de ${MAX_HORAS_ALUMNO_POR_DIA} horas por día.`
      });
    }
  }

  let siguienteId =
    existentes.length > 0
      ? Math.max(...existentes.map((r: Reserva) => r.id || 0)) + 1
      : 1;

  const nuevasReservas: Reserva[] = slots.map((slot) => ({
    id: siguienteId++,
    espacio: slot.espacio,
    tipoEspacio: slot.tipoEspacio,
    fecha,
    bloqueHorario: slot.bloqueHorario,
    motivo: req.body.motivo.trim(),
    cantidadPersonas: Number(req.body.cantidadPersonas),
    estado: req.body.estado || 'Confirmada',
    autor,
    rol
  }));

  db.reservas.push(...nuevasReservas);
  saveDb(db);

  if (esMultiple) {
    return res.status(201).json({
      mensaje: `Se registraron ${nuevasReservas.length} reservas correctamente`,
      total: nuevasReservas.length,
      reservas: nuevasReservas
    });
  }

  res.status(201).json(nuevasReservas[0]);
};

// 4. PUT /reservas/:id
export const actualizarReserva = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const validacion = validarReserva(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ mensaje: validacion.mensaje });
  }

  const db = getDb();
  const index = (db.reservas || []).findIndex((r: Reserva) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Reserva no encontrada' });
  }

  const rol = determinarRol(req.body);
  const reservaActualizada: Reserva = {
    id,
    espacio: req.body.espacio.trim(),
    tipoEspacio: req.body.tipoEspacio.trim(),
    fecha: req.body.fecha,
    bloqueHorario: req.body.bloqueHorario.trim(),
    motivo: req.body.motivo.trim(),
    cantidadPersonas: Number(req.body.cantidadPersonas),
    estado: req.body.estado || 'Confirmada',
    autor: req.body.autor.trim(),
    rol
  };

  db.reservas[index] = reservaActualizada;
  saveDb(db);

  res.status(200).json(reservaActualizada);
};

// 5. PATCH /reservas/:id
export const parchearReserva = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = getDb();
  const index = (db.reservas || []).findIndex((r: Reserva) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Reserva no encontrada' });
  }

  const reserva = db.reservas[index];

  if (req.body.estado !== undefined) {
    reserva.estado = req.body.estado;
  }
  if (req.body.motivo !== undefined) {
    reserva.motivo = req.body.motivo.trim();
  }

  db.reservas[index] = reserva;
  saveDb(db);

  res.status(200).json(reserva);
};

// 6. DELETE /reservas/:id
export const eliminarReserva = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = getDb();
  const index = (db.reservas || []).findIndex((r: Reserva) => r.id === id);

  if (index === -1) {
    return res.status(404).json({ mensaje: 'Reserva no encontrada' });
  }

  const [eliminada] = db.reservas.splice(index, 1);
  saveDb(db);

  res.status(200).json(eliminada);
};