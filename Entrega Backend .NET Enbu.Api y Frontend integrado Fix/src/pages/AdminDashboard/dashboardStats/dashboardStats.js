import { flattenTree } from '../../../utils/categoryTree/categoryTree';
import { taxParts } from '../../../utils/tax/tax';
import { products } from '../../Catalog/data/products';
import { listings } from '../../Management/data/listings';

const priceByName = new Map([
  ...products.map((item) => [item.name.toLowerCase(), { price: item.price, categoryId: item.categoryId }]),
  ...listings.map((item) => [item.nombre.toLowerCase(), { price: item.precioBase, categoryId: item.categoriaId }]),
]);

export function orderAmount(order) {
  if (Number.isFinite(Number(order.total)) && Number(order.total) > 0) return Number(order.total);
  const items = Array.isArray(order.productos) ? order.productos : [];
  const sum = items.reduce((acc, name) => {
    const found = priceByName.get(String(name).toLowerCase());
    return acc + (found ? found.price : 35000);
  }, 0);
  return sum || 35000;
}

export function filterOrdersByPeriod(orders, period, today = new Date()) {
  if (!period || period === 'todo') return orders;
  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 0;
  if (!days) return orders;
  const limit = new Date(today);
  limit.setHours(0, 0, 0, 0);
  limit.setDate(limit.getDate() - days);
  const isoLimit = limit.toISOString().slice(0, 10);
  return orders.filter((order) => String(order.fecha || '') >= isoLimit);
}

export function buildDashboardStats({ sales = [], purchases = [], people = [], tree = [], period = 'todo', today = new Date() }) {
  const seen = new Set();
  const combined = [];
  for (const order of [...sales, ...purchases]) {
    if (!order?.numero || seen.has(order.numero)) continue;
    seen.add(order.numero);
    combined.push({
      ...order,
      comprador: order.comprador || 'Cliente',
      vendedor: order.vendedor || 'Taller Andino',
      total: orderAmount(order),
    });
  }

  const filtered = filterOrdersByPeriod(combined, period, today);
  const validOrders = filtered.filter((order) => order.estado !== 'Cancelada');
  const totalSales = validOrders.reduce((sum, order) => sum + order.total, 0);
  const { neto, iva } = taxParts(totalSales);
  const avgTicket = validOrders.length ? Math.round(totalSales / validOrders.length) : 0;

  const flatCategories = flattenTree(tree);
  const categoryLabels = new Map(flatCategories.map((cat) => [cat.id, cat.label]));
  const activeCategories = flatCategories.filter((cat) => cat.activa !== false).length;

  const byMonthMap = new Map();
  const byCategoryMap = new Map();
  const byProductMap = new Map();
  const byStatusMap = new Map();

  for (const order of filtered) {
    const status = order.estado || 'Recibido';
    byStatusMap.set(status, (byStatusMap.get(status) || 0) + 1);

    if (order.estado === 'Cancelada') continue;

    const month = String(order.fecha || '').slice(0, 7) || '2026-11';
    const currentMonth = byMonthMap.get(month) || { mes: month, ventas: 0, pedidos: 0 };
    currentMonth.ventas += order.total;
    currentMonth.pedidos += 1;
    byMonthMap.set(month, currentMonth);

    for (const itemName of order.productos || []) {
      const info = priceByName.get(String(itemName).toLowerCase());
      const amount = info ? info.price : order.total;
      const catId = info?.categoryId || 'otros-productos';
      const catLabel = categoryLabels.get(catId) || 'General';
      byCategoryMap.set(catLabel, (byCategoryMap.get(catLabel) || 0) + amount);

      const prod = byProductMap.get(itemName) || { nombre: itemName, unidades: 0, monto: 0 };
      prod.unidades += 1;
      prod.monto += amount;
      byProductMap.set(itemName, prod);
    }
  }

  const salesByMonth = [...byMonthMap.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  const salesByCategory = [...byCategoryMap.entries()]
    .map(([categoria, monto]) => ({ categoria, monto }))
    .sort((a, b) => b.monto - a.monto);
  const topProducts = [...byProductMap.values()].sort((a, b) => b.monto - a.monto).slice(0, 6);
  const ordersByStatus = [...byStatusMap.entries()].map(([estado, cantidad]) => ({ estado, cantidad }));

  const entrepreneurs = people.filter((person) => (person.roles || []).includes('emprendedor')).length;
  const activeUsers = people.filter((person) => person.activo !== false).length;

  return {
    totalSales,
    neto,
    iva,
    orderCount: filtered.length,
    avgTicket,
    totalUsers: people.length,
    activeUsers,
    entrepreneurs,
    activeCategories,
    salesByMonth,
    salesByCategory,
    topProducts,
    ordersByStatus,
    recentOrders: [...filtered].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 8),
  };
}
