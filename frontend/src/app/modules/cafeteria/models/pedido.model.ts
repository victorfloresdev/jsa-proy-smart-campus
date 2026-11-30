
export type EstadoPedido = 'En preparación' | 'Entregado';

export type DiaSemana =
  | 'domingo'
  | 'lunes'
  | 'martes'
  | 'miercoles'
  | 'jueves'
  | 'viernes'
  | 'sabado';

export interface PlatoMenu {
  plato: string;
  categoria: string;
  precio: number;
  carta: string;
  disponible: boolean;
  diasDisponibles: DiaSemana[];
}

export interface Pedido {
  id?: number;
  plato: string;
  categoria: string;
  precio: number;
  cantidad: number;
  total: number;
  fecha: string;
  estado: EstadoPedido;
  autor: string;
}
