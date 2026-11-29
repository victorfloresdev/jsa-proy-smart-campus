import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  Reserva,
  ReservaSlotSeleccionado,
  ESPACIOS_CAMPUS,
  BLOQUES_HORARIOS,
  MAX_HORAS_ALUMNO_DIA,
  calcularHorasBloque
} from '../../models/reserva.model';
import { SesionService } from '../../../../core/services/sesion.service';

@Component({
  selector: 'app-disponibilidad-grid',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './disponibilidad-grid.component.html'
})
export class DisponibilidadGridComponent implements OnChanges {
  readonly sesionService = inject(SesionService);

  @Input({ required: true }) reservas: Reserva[] = [];
  @Input({ required: true }) fechaSeleccionada: string = '';
  @Output() reservarBloque = new EventEmitter<{
    espacio: string;
    tipoEspacio: string;
    bloque: string;
  }>();
  @Output() reservarMultiples = new EventEmitter<ReservaSlotSeleccionado[]>();

  readonly espacios = ESPACIOS_CAMPUS;
  readonly bloques = BLOQUES_HORARIOS;
  readonly seleccionesAdmin = signal<ReservaSlotSeleccionado[]>([]);

  constructor() {
    effect(() => {
      this.sesionService.usuarioActivo();
      this.seleccionesAdmin.set([]);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['fechaSeleccionada']) {
      this.seleccionesAdmin.set([]);
    }
  }

  esFechaPasada(): boolean {
    if (!this.fechaSeleccionada) return false;
    const hoyStr = new Date().toISOString().split('T')[0];
    return this.fechaSeleccionada < hoyStr;
  }

  obtenerReserva(espacio: string, bloque: string): Reserva | undefined {
    return this.reservas.find(
      (r) =>
        r.espacio === espacio &&
        r.bloqueHorario === bloque &&
        r.fecha === this.fechaSeleccionada
    );
  }

  usuarioTieneReservaEnBloque(bloque: string): boolean {
    if (this.sesionService.esAdmin()) return false;
    const usuario = this.sesionService.usuarioActivo();
    return this.reservas.some(
      (r) =>
        r.autor === usuario &&
        r.fecha === this.fechaSeleccionada &&
        r.bloqueHorario === bloque
    );
  }

  horasUsuarioEnFecha(): number {
    const usuario = this.sesionService.usuarioActivo();
    return this.reservas
      .filter((r) => r.autor === usuario && r.fecha === this.fechaSeleccionada)
      .reduce((total, r) => total + calcularHorasBloque(r.bloqueHorario), 0);
  }

  alumnoSuperaLimiteDiario(bloque: string): boolean {
    if (this.sesionService.esAdmin()) return false;
    const horasActuales = this.horasUsuarioEnFecha();
    return horasActuales + calcularHorasBloque(bloque) > MAX_HORAS_ALUMNO_DIA;
  }

  estaSeleccionadoAdmin(espacio: string, bloque: string): boolean {
    return this.seleccionesAdmin().some(
      (s) => s.espacio === espacio && s.bloqueHorario === bloque
    );
  }

  onSeleccionar(espacio: string, tipoEspacio: string, bloque: string): void {
    if (this.esFechaPasada() || this.obtenerReserva(espacio, bloque)) {
      return;
    }

    if (this.sesionService.esAdmin()) {
      this.seleccionesAdmin.update((actuales) => {
        const existe = actuales.some(
          (s) => s.espacio === espacio && s.bloqueHorario === bloque
        );
        if (existe) {
          return actuales.filter(
            (s) => !(s.espacio === espacio && s.bloqueHorario === bloque)
          );
        }
        return [...actuales, { espacio, tipoEspacio, bloqueHorario: bloque }];
      });
      return;
    }

    if (!this.usuarioTieneReservaEnBloque(bloque) && !this.alumnoSuperaLimiteDiario(bloque)) {
      this.reservarBloque.emit({ espacio, tipoEspacio, bloque });
    }
  }

  limpiarSeleccionesAdmin(): void {
    this.seleccionesAdmin.set([]);
  }

  confirmarSeleccionesAdmin(): void {
    const seleccion = this.seleccionesAdmin();
    if (seleccion.length > 0) {
      this.reservarMultiples.emit(seleccion);
    }
  }
}