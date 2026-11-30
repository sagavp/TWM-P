import { useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AdminLayout from '../../components/templates/AdminLayout/AdminLayout';
import { CategoriesContext } from '../../context/Categories/Categories';
import { PeopleContext } from '../../context/People/People';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import { categoryTree as defaultTree } from '../Catalog/data/categories';
import { purchases as defaultPurchases } from '../Purchases/data/purchases';
import { orders as defaultSales } from '../Sales/data/orders';
import KpiCard from './components/KpiCard/KpiCard';
import { buildDashboardStats } from './dashboardStats/dashboardStats';

const periods = [
  { value: '7d', label: 'Últimos 7 Días' },
  { value: '30d', label: 'Últimos 30 Días' },
  { value: '90d', label: 'Últimos 90 Días' },
  { value: 'todo', label: 'Todo El Historial' },
];

const chartColors = ['#2E7D32', '#1565C0', '#EF6C00', '#6A1B9A', '#C62828', '#00838F'];

function formatCurrency(value) {
  return `$ ${Number(value || 0).toLocaleString('es-CL')}`;
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState('todo');
  const [remoteSummary, setRemoteSummary] = useState(null);
  const shop = useContext(ShopContext);
  const people = useContext(PeopleContext);
  const categories = useContext(CategoriesContext);

  useEffect(() => {
    api('/api/admin/resumen')
      .then((res) => {
        if (res && typeof res === 'object') setRemoteSummary(res);
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(
    () =>
      buildDashboardStats({
        sales: shop?.sales || defaultSales,
        purchases: shop?.purchases || defaultPurchases,
        people: people?.people || [],
        tree: categories?.tree || defaultTree,
        period,
      }),
    [shop, people, categories, period],
  );

  return (
    <AdminLayout
      title="Dashboard De Ventas Y Actividad"
      actions={
        <TextField
          select
          size="small"
          label="Periodo"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          SelectProps={{ native: true }}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 200, bgcolor: 'background.paper' }}
        >
          {periods.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </TextField>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiCard
          label="Ventas Totales"
          value={formatCurrency(remoteSummary?.ventasTotales ?? stats.totalSales)}
          subtitle={`Neto ${formatCurrency(remoteSummary?.montoNeto ?? stats.neto)}`}
        />
        <KpiCard
          label="IVA Recaudado (19%)"
          value={formatCurrency(remoteSummary?.ivaRecaudado ?? stats.iva)}
          subtitle={`Ticket Promedio ${formatCurrency(stats.avgTicket)}`}
        />
        <KpiCard
          label="Pedidos Registrados"
          value={String(remoteSummary?.pedidos ?? stats.orderCount)}
          subtitle={`${stats.topProducts.length} productos con movimiento`}
        />
        <KpiCard
          label="Usuarios Y Categorías"
          value={`${remoteSummary?.usuarios ?? stats.totalUsers} Usuarios`}
          subtitle={`${remoteSummary?.emprendedores ?? stats.entrepreneurs} emprendedores · ${remoteSummary?.categorias ?? stats.activeCategories} categorías activas`}
        />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
          gap: 3,
          mb: 3,
        }}
      >
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2.5, boxShadow: 1 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Evolución De Ventas Por Mes
          </Typography>
          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.salesByMonth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="mes" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="ventas" name="Ventas ($)" stroke="#1565C0" fill="#90CAF9" />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2.5, boxShadow: 1 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Ventas Por Categoría
          </Typography>
          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.salesByCategory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="categoria" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="monto" name="Monto ($)" fill="#2E7D32" />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2.5, boxShadow: 1 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Pedidos Por Estado
          </Typography>
          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.ordersByStatus} dataKey="cantidad" nameKey="estado" outerRadius={85} label>
                  {stats.ordersByStatus.map((entry, index) => (
                    <Cell key={entry.estado} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2.5, boxShadow: 1 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Productos Más Vendidos
          </Typography>
          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="nombre" type="category" width={130} />
                <Tooltip />
                <Bar dataKey="monto" name="Ventas ($)" fill="#EF6C00" />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      </Box>

      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2.5, boxShadow: 1 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Últimas Ventas Registradas
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'primary.main' }}>
              {['N.º Orden', 'Fecha', 'Comprador', 'Productos', 'Estado', 'Total (IVA Incl.)'].map((header) => (
                <TableCell key={header} sx={{ fontWeight: 700, color: 'primary.contrastText' }}>
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {stats.recentOrders.map((order) => (
              <TableRow key={order.numero}>
                <TableCell>{order.numero}</TableCell>
                <TableCell>{order.fecha}</TableCell>
                <TableCell>{order.comprador}</TableCell>
                <TableCell>{(order.productos || []).join(', ')}</TableCell>
                <TableCell>
                  <Chip label={order.estado} size="small" />
                </TableCell>
                <TableCell>{formatCurrency(order.total)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </AdminLayout>
  );
}
