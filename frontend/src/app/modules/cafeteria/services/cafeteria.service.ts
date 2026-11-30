
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import {
  Pedido,
  PlatoMenu,
  DiaSemana
} from '../models/pedido.model';

@Injectable({
  providedIn: 'root'
})
export class CafeteriaService {

  private readonly apiUrl = 'http://localhost:3000/pedidos';

  // Catálogo de platos y disponibilidad programada
  readonly menuDelDia: PlatoMenu[] = [

    {
      plato: 'Lomo Saltado Ejecutivo',
      categoria: 'Platos de fondo',
      precio: 14.50,
      carta: 'Almuerzos',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves', 'viernes'
      ]
    },

    {
      plato: 'Pollo a la Plancha con Ensalada',
      categoria: 'Platos de fondo',
      precio: 12.00,
      carta: 'Almuerzos',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves', 'viernes'
      ]
    },

    {
      plato: 'Arroz Chaufa Especial',
      categoria: 'Platos de fondo',
      precio: 13.00,
      carta: 'Almuerzos',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'
      ]
    },

    {
      plato: 'Jugo de Maracuyá',
      categoria: 'Bebidas',
      precio: 5.00,
      carta: 'Bebidas',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves',
        'viernes', 'sabado'
      ]
    },

    {
      plato: 'Sándwich Triple',
      categoria: 'Sándwiches',
      precio: 7.50,
      carta: 'Cafetería',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves',
        'viernes', 'sabado'
      ]
    },

    {
      plato: 'Jugo de Maracuyá + Sándwich Triple',
      categoria: 'Combos',
      precio: 9.50,
      carta: 'Combos',
      disponible: true,
      diasDisponibles: [
        'lunes', 'martes', 'miercoles', 'jueves', 'viernes'
      ]
    }

  ];

  // Signals privados
  private readonly _pedidos = signal<Pedido[]>([]);
  private readonly _cargando = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  // Signals públicos de solo lectura
  readonly pedidos = this._pedidos.asReadonly();
  readonly cargando = this._cargando.asReadonly();
  readonly error = this._error.asReadonly();

  constructor(private http: HttpClient) {}

  // ==========================================
  // DISPONIBILIDAD DE LOS PLATOS
  // ==========================================

  private obtenerDiaActual(): DiaSemana {

    const dias: DiaSemana[] = [
      'domingo',
      'lunes',
      'martes',
      'miercoles',
      'jueves',
      'viernes',
      'sabado'
    ];

    return dias[new Date().getDay()];
  }

  estaDisponible(plato: PlatoMenu): boolean {

    const diaActual = this.obtenerDiaActual();

    return (
      plato.disponible &&
      plato.diasDisponibles.includes(diaActual)
    );
  }

  obtenerPlatosDisponibles(): PlatoMenu[] {

    return this.menuDelDia.filter(
      plato => this.estaDisponible(plato)
    );
  }

  obtenerCartas(): string[] {

    return [
      ...new Set(
        this.menuDelDia.map(plato => plato.carta)
      )
    ];
  }

  obtenerPlatosPorCarta(carta: string): PlatoMenu[] {

    return this.menuDelDia.filter(
      plato => plato.carta === carta
    );
  }

  // ==========================================
  // GESTIÓN DE PEDIDOS
  // ==========================================

  listar(): void {

    this._cargando.set(true);
    this._error.set(null);

    this.http.get<Pedido[]>(this.apiUrl).subscribe({

      next: (pedidos) => {
        this._pedidos.set(pedidos);
        this._cargando.set(false);
      },

      error: () => {
        this._error.set('No se pudieron cargar los pedidos.');
        this._cargando.set(false);
      }

    });
  }

  crear(pedido: Omit<Pedido, 'id'>): Observable<Pedido> {

    return this.http.post<Pedido>(
      this.apiUrl,
      pedido
    ).pipe(
      tap(() => this.listar())
    );
  }

  marcarEntregado(id: number): Observable<Pedido> {

    return this.http.patch<Pedido>(
      `${this.apiUrl}/${id}`,
      {
        estado: 'Entregado'
      }
    ).pipe(
      tap(() => this.listar())
    );
  }

  eliminar(id: number): Observable<void> {

    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    ).pipe(
      tap(() => this.listar())
    );
  }

}
