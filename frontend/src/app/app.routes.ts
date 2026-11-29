import { Routes } from '@angular/router';
import { CafeteriaPanelComponent } from './modules/cafeteria/pages/cafeteria-panel/cafeteria-panel.component';
import { PedidoFormComponent } from './modules/cafeteria/pages/pedido-form/pedido-form.component';
import { TicketListComponent } from './modules/tickets/pages/ticket-list/ticket-list.component';
import { TicketFormComponent } from './modules/tickets/pages/ticket-form/ticket-form.component';
import { TicketDetailComponent } from './modules/tickets/pages/ticket-detail/ticket-detail.component';
import { ObjetosTableroComponent } from './modules/objetos-perdidos/pages/objetos-tablero/objetos-tablero.component';
import { ObjetoFormComponent } from './modules/objetos-perdidos/pages/objeto-form/objeto-form.component';
import { ReservasVistaComponent } from './modules/reservas/pages/reservas-vista/reservas-vista.component';
import { ReservaFormComponent } from './modules/reservas/pages/reserva-form/reserva-form.component';
import { CarpoolingListComponent } from './modules/carpooling/pages/carpooling-list/carpooling-list.component';
import { CarpoolingFormComponent } from './modules/carpooling/pages/carpooling-form/carpooling-form.component';

export const routes: Routes = [
  { path: '', redirectTo: 'rutas', pathMatch: 'full' },
  { path: 'cafeteria', component: CafeteriaPanelComponent },
  { path: 'cafeteria/nuevo-pedido', component: PedidoFormComponent },
  { path: 'tickets', component: TicketListComponent },
  { path: 'tickets/nuevo', component: TicketFormComponent },
  { path: 'tickets/:id', component: TicketDetailComponent },
  { path: 'objetos-perdidos', component: ObjetosTableroComponent },
  { path: 'objetos-perdidos/publicar', component: ObjetoFormComponent },
  { path: 'reservas', component: ReservasVistaComponent },
  { path: 'reservas/nueva', component: ReservaFormComponent },
  { path: 'rutas', component: CarpoolingListComponent },
  { path: 'rutas/nuevo', component: CarpoolingFormComponent },
  { path: 'rutas/editar/:id', component: CarpoolingFormComponent },
  { path: '**', redirectTo: 'rutas' },
];