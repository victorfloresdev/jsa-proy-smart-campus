import { Component, effect, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { ReservaService } from '../../services/reserva.service';
import { SesionService } from '../../../../core/services/sesion.service';
import {
  ESPACIOS_CAMPUS,
  BLOQUES_HORARIOS,
  EspacioCampus,
  ReservaSlotSeleccionado,
  MAX_HORAS_ALUMNO_DIA,
  calcularHorasBloque
} from '../../models/reserva.model';

@Component({
  selector: 'app-reserva-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reserva-form.component.html'
})
export class ReservaFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly reservaService = inject(ReservaService);
  readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly espacios = ESPACIOS_CAMPUS;
  readonly bloques = BLOQUES_HORARIOS;
  readonly fechaMinima = new Date().toISOString().split('T')[0];

  reservaForm!: FormGroup;
  mensajeError: string | null = null;
  guardando = false;

  espaciosMarcados = new Set<string>();
  bloquesMarcados = new Set<string>();
  slotsAdmin: ReservaSlotSeleccionado[] = [];

  constructor() {
    effect(() => {
      const esAdmin = this.sesionService.esAdmin();
      if (this.reservaForm) {
        this.actualizarValidadoresPorRol(esAdmin);
      }
    });
  }

  ngOnInit(): void {
    const query = this.route.snapshot.queryParams;

    this.reservaForm = this.fb.group({
      espacio: [query['espacio'] || '', [Validators.required]],
      tipoEspacio: [query['tipoEspacio'] || '', [Validators.required]],
      fecha: [query['fecha'] || this.fechaMinima, [Validators.required]],
      bloqueHorario: [query['bloque'] || '', [Validators.required]],
      cantidadPersonas: [2, [Validators.required, Validators.min(2), Validators.max(10)]],
      motivo: ['', [Validators.required, Validators.minLength(5)]]
    });

    if (query['selecciones']) {
      try {
        const parsed = JSON.parse(query['selecciones']) as ReservaSlotSeleccionado[];
        if (Array.isArray(parsed)) {
          this.slotsAdmin = parsed.filter(
            (s) => s?.espacio && s?.tipoEspacio && s?.bloqueHorario
          );
          this.sincronizarMarcadosDesdeSlots();
        }
      } catch {
        this.slotsAdmin = [];
      }
    } else if (query['espacio'] && query['tipoEspacio'] && query['bloque']) {
      this.slotsAdmin = [
        {
          espacio: query['espacio'],
          tipoEspacio: query['tipoEspacio'],
          bloqueHorario: query['bloque']
        }
      ];
      this.sincronizarMarcadosDesdeSlots();
    }

    this.actualizarValidadoresPorRol(this.sesionService.esAdmin());
  }

  private actualizarValidadoresPorRol(esAdmin: boolean): void {
    const espacioCtrl = this.reservaForm.get('espacio');
    const tipoCtrl = this.reservaForm.get('tipoEspacio');
    const bloqueCtrl = this.reservaForm.get('bloqueHorario');

    if (esAdmin) {
      espacioCtrl?.clearValidators();
      tipoCtrl?.clearValidators();
      bloqueCtrl?.clearValidators();
    } else {
      espacioCtrl?.setValidators([Validators.required]);
      tipoCtrl?.setValidators([Validators.required]);
      bloqueCtrl?.setValidators([Validators.required]);
    }

    espacioCtrl?.updateValueAndValidity();
    tipoCtrl?.updateValueAndValidity();
    bloqueCtrl?.updateValueAndValidity();
  }

  private sincronizarMarcadosDesdeSlots(): void {
    this.espaciosMarcados = new Set(this.slotsAdmin.map((s) => s.espacio));
    this.bloquesMarcados = new Set(this.slotsAdmin.map((s) => s.bloqueHorario));
  }

  onEspacioChange(): void {
    const espSeleccionado = this.reservaForm.get('espacio')?.value;
    const encontrado = this.espacios.find((e) => e.nombre === espSeleccionado);
    if (encontrado) {
      this.reservaForm.patchValue({ tipoEspacio: encontrado.tipo });
    }
  }

  toggleEspacioAdmin(esp: EspacioCampus): void {
    if (this.espaciosMarcados.has(esp.nombre)) {
      this.espaciosMarcados.delete(esp.nombre);
      this.slotsAdmin = this.slotsAdmin.filter((s) => s.espacio !== esp.nombre);
      return;
    }

    this.espaciosMarcados.add(esp.nombre);
    for (const bloque of this.bloquesMarcados) {
      const yaExiste = this.slotsAdmin.some(
        (s) => s.espacio === esp.nombre && s.bloqueHorario === bloque
      );
      if (!yaExiste) {
        this.slotsAdmin.push({
          espacio: esp.nombre,
          tipoEspacio: esp.tipo,
          bloqueHorario: bloque
        });
      }
    }
  }

  toggleBloqueAdmin(bloque: string): void {
    if (this.bloquesMarcados.has(bloque)) {
      this.bloquesMarcados.delete(bloque);
      this.slotsAdmin = this.slotsAdmin.filter((s) => s.bloqueHorario !== bloque);
      return;
    }

    this.bloquesMarcados.add(bloque);
    for (const nombreEspacio of this.espaciosMarcados) {
      const esp = this.espacios.find((e) => e.nombre === nombreEspacio);
      if (!esp) continue;
      const yaExiste = this.slotsAdmin.some(
        (s) => s.espacio === esp.nombre && s.bloqueHorario === bloque
      );
      if (!yaExiste) {
        this.slotsAdmin.push({
          espacio: esp.nombre,
          tipoEspacio: esp.tipo,
          bloqueHorario: bloque
        });
      }
    }
  }

  quitarSlotAdmin(slot: ReservaSlotSeleccionado): void {
    this.slotsAdmin = this.slotsAdmin.filter(
      (s) => !(s.espacio === slot.espacio && s.bloqueHorario === slot.bloqueHorario)
    );
    this.sincronizarMarcadosDesdeSlots();
  }

  slotOcupadoEnFecha(slot: ReservaSlotSeleccionado): boolean {
    const fecha = this.reservaForm?.get('fecha')?.value;
    if (!fecha) return false;
    return this.reservaService.reservas().some(
      (r) =>
        r.espacio === slot.espacio &&
        r.fecha === fecha &&
        r.bloqueHorario === slot.bloqueHorario
    );
  }

  horasUsadasEnFecha(): number {
    const fecha = this.reservaForm?.get('fecha')?.value;
    if (!fecha) return 0;
    return this.reservaService.horasReservadasPorUsuarioEnFecha(
      this.sesionService.usuarioActivo(),
      fecha
    );
  }

  guardar(): void {
    if (this.reservaForm.invalid) {
      this.reservaForm.markAllAsTouched();
      return;
    }

    const val = this.reservaForm.value;
    const usuarioActivo = this.sesionService.usuarioActivo();

    if (val.fecha < this.fechaMinima) {
      this.mensajeError = 'No puedes realizar reservas para fechas pasadas.';
      return;
    }

    if (this.sesionService.esAdmin()) {
      this.guardarComoAdmin(val, usuarioActivo);
      return;
    }

    this.guardarComoAlumno(val, usuarioActivo);
  }

  private guardarComoAdmin(val: any, usuarioActivo: string): void {
    if (this.slotsAdmin.length === 0) {
      this.mensajeError =
        'Como administrador debes seleccionar al menos un ambiente y un bloque horario.';
      return;
    }

    const ocupados = this.slotsAdmin.filter((s) => this.slotOcupadoEnFecha(s));
    if (ocupados.length > 0) {
      const detalle = ocupados
        .map((o) => `${o.espacio} (${o.bloqueHorario})`)
        .join(', ');
      this.mensajeError = `Los siguientes horarios ya están ocupados en la fecha elegida: ${detalle}`;
      return;
    }

    this.guardando = true;
    this.mensajeError = null;

    this.reservaService
      .crear({
        selecciones: this.slotsAdmin,
        fecha: val.fecha,
        cantidadPersonas: Number(val.cantidadPersonas),
        motivo: val.motivo,
        estado: 'Confirmada',
        autor: usuarioActivo,
        rol: 'admin'
      })
      .subscribe({
        next: () => {
          this.guardando = false;
          this.router.navigate(['/reservas']);
        },
        error: (err) => {
          this.mensajeError =
            err?.error?.mensaje || 'Ocurrió un error al procesar las reservas.';
          this.guardando = false;
        }
      });
  }

  private guardarComoAlumno(val: any, usuarioActivo: string): void {
    const conflictoEspacio = this.reservaService.reservas().some(
      (r) =>
        r.espacio === val.espacio &&
        r.fecha === val.fecha &&
        r.bloqueHorario === val.bloqueHorario
    );

    if (conflictoEspacio) {
      this.mensajeError =
        'El espacio seleccionado ya se encuentra reservado en esta fecha y horario.';
      return;
    }

    const conflictoUsuario = this.reservaService.reservas().some(
      (r) =>
        r.autor === usuarioActivo &&
        r.fecha === val.fecha &&
        r.bloqueHorario === val.bloqueHorario
    );

    if (conflictoUsuario) {
      this.mensajeError =
        'Ya tienes una reserva registrada en este mismo horario. Como alumno solo puedes reservar un ambiente a la vez.';
      return;
    }

    const horasActuales = this.reservaService.horasReservadasPorUsuarioEnFecha(
      usuarioActivo,
      val.fecha
    );
    const horasSolicitadas = calcularHorasBloque(val.bloqueHorario);

    if (horasActuales + horasSolicitadas > MAX_HORAS_ALUMNO_DIA) {
      this.mensajeError = `Has alcanzado el límite máximo de ${MAX_HORAS_ALUMNO_DIA} horas por día para alumnos.`;
      return;
    }

    this.guardando = true;
    this.mensajeError = null;

    const nuevaReserva = {
      ...val,
      estado: 'Confirmada' as const,
      autor: usuarioActivo,
      rol: 'alumno' as const
    };

    this.reservaService.crear(nuevaReserva).subscribe({
      next: () => {
        this.guardando = false;
        this.router.navigate(['/reservas']);
      },
      error: (err) => {
        this.mensajeError =
          err?.error?.mensaje || 'Ocurrió un error al procesar la reserva.';
        this.guardando = false;
      }
    });
  }
}