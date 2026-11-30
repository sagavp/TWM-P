import { expect, test } from 'vitest';
import { buildDashboardStats, orderAmount } from './dashboardStats';

test('calcula ventas totales, IVA, ticket promedio y agrupaciones para gráficos', () => {
  const sales = [
    { numero: '101', fecha: '2026-11-10', comprador: 'Camila', estado: 'Entregado', productos: ['Notebook 14 Pulgadas'] },
    { numero: '102', fecha: '2026-11-15', comprador: 'Pedro', estado: 'Enviado', productos: ['Audífonos Inalámbricos'] },
  ];
  const people = [
    { rut: '11.111.111-1', roles: ['cliente', 'emprendedor'], activo: true },
    { rut: '22.222.222-2', roles: ['administrador'], activo: true },
  ];
  const tree = [{ id: 'computacion', label: 'Computación', activa: true }];

  expect(orderAmount(sales[0])).toBe(549990);
  const stats = buildDashboardStats({ sales, purchases: [], people, tree });
  expect(stats.totalSales).toBe(589980);
  expect(stats.neto + stats.iva).toBe(589980);
  expect(stats.orderCount).toBe(2);
  expect(stats.totalUsers).toBe(2);
  expect(stats.entrepreneurs).toBe(1);
  expect(stats.salesByMonth).toHaveLength(1);
  expect(stats.topProducts[0].nombre).toBe('Notebook 14 Pulgadas');
});
