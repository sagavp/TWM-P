import { useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AccountSidebar from '../../components/organisms/AccountSidebar/AccountSidebar';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { useNotify } from '../../context/Notification/Notification';
import { ShopContext, transaccionDe } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import { orders } from './data/orders';

const headerCellSx = { fontWeight: 700, color: 'primary.contrastText', bgcolor: 'primary.main' };

const periods = [
  { value: 'mes', label: 'Último Mes' },
  { value: 'tres', label: 'Últimos 3 Meses' },
  { value: 'anio', label: 'Este Año' },
  { value: 'todas', label: 'Todas' },
];

function isoDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function periodStart(period) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  if (period === 'mes') date.setDate(date.getDate() - 30);
  if (period === 'tres') date.setDate(date.getDate() - 90);
  if (period === 'anio') date.setMonth(0, 1);
  return isoDate(date);
}

export default function Sales() {
  const navigate = useNavigate();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [period, setPeriod] = useState('mes');
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOrder, setInfoOrder] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [courier, setCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [eventText, setEventText] = useState('');
  const shop = useContext(ShopContext);
  const notify = useNotify();
  const [localOrders, setLocalOrders] = useState(() =>
    orders.map((order) => ({ ...order, estadoTransaccion: transaccionDe(order.estado) })),
  );
  const [remoteSales, setRemoteSales] = useState([]);

  useEffect(() => {
    api('/api/compras/ventas')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length) setRemoteSales(rows);
      })
      .catch(() => {});
  }, []);

  const baseSource = shop
    ? [
        ...shop.sales,
        ...shop.purchases
          .filter((order) => order.vendedor === 'Taller Andino')
          .map((order) => ({ ...order, comprador: 'Cliente' })),
      ]
    : localOrders;
  const source = useMemo(() => {
    if (!remoteSales.length) return baseSource;
    const seen = new Set(remoteSales.map((item) => String(item.numero)));
    return [...remoteSales, ...baseSource.filter((item) => !seen.has(String(item.numero)))];
  }, [remoteSales, baseSource]);
  const remoteNums = useMemo(() => new Set(remoteSales.map((item) => String(item.numero))), [remoteSales]);

  const visible = useMemo(() => {
    const text = orderQuery.trim().toLowerCase();
    const start = period === 'todas' ? null : periodStart(period);
    return source.filter((order) => {
      const inPeriod = !start || order.fecha >= start;
      const matches = !text || order.numero.toLowerCase().includes(text);
      return inPeriod && matches;
    });
  }, [source, orderQuery, period]);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function openInfo(order) {
    console.log(order);
    setCourier(order.seguimiento?.courier || '');
    setTrackingNumber(order.seguimiento?.numero || '');
    setEventText('');
    setInfoOrder(order);
    setInfoOpen(true);
  }

  function advance(order) {
    if (order.estado === 'Entregado' || order.estado === 'Cancelada') return;
    const nextState = order.estado === 'Recibido' ? 'En Preparación' : order.estado === 'En Preparación' ? 'Enviado' : 'Entregado';
    console.log({ tipo: 'estado', orden: order.numero, estado: order.estado });
    if (remoteNums.has(String(order.numero))) {
      api(`/api/compras/${encodeURIComponent(order.numero)}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: nextState }),
      }).catch((err) => notify.error(err?.message || 'No se pudo actualizar el estado'));
      setRemoteSales((current) =>
        current.map((item) =>
          String(item.numero) === String(order.numero)
            ? { ...item, estado: nextState, estadoTransaccion: transaccionDe(nextState) }
            : item,
        ),
      );
    }
    if (shop) shop.advanceSale(order.numero);
    else {
      setLocalOrders((current) =>
        current.map((item) => {
          if (item.numero !== order.numero) return item;
          const estado = item.estado === 'Recibido' ? 'En Preparación' : item.estado === 'En Preparación' ? 'Enviado' : 'Entregado';
          return { ...item, estado, estadoTransaccion: transaccionDe(estado) };
        }),
      );
    }
    notify.success('Estado de venta actualizado con éxito');
    setInfoOpen(false);
  }

  function saveTracking(order) {
    const seguimiento = {
      numero: trackingNumber.trim() || order.seguimiento?.numero || order.numero,
      courier: courier.trim() || order.seguimiento?.courier || 'Starken',
      entrega: order.seguimiento?.entrega || 'Por Confirmar',
      destino: order.seguimiento?.destino || 'Santiago',
      eventos: [
        ...(order.seguimiento?.eventos || []),
        ...(eventText.trim() ? [{ texto: eventText.trim(), cuando: 'Ahora' }] : []),
      ],
    };
    console.log({ tipo: 'seguimiento', orden: order.numero, envio: seguimiento.numero, courier: seguimiento.courier });
    if (remoteNums.has(String(order.numero))) {
      api(`/api/compras/${encodeURIComponent(order.numero)}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado: order.estado, courier: seguimiento.courier }),
      }).catch((err) => notify.error(err?.message || 'No se pudo guardar el seguimiento'));
      setRemoteSales((current) =>
        current.map((item) =>
          String(item.numero) === String(order.numero) ? { ...item, seguimiento } : item,
        ),
      );
    }
    shop?.updateTracking(order.numero, seguimiento);
    setEventText('');
    notify.success('Seguimiento de envío guardado con éxito');
    setInfoOpen(false);
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif',
      }}
    >
      <StoreHeader
        query={catalogQuery}
        onQueryChange={setCatalogQuery}
        onSearchSubmit={searchCatalog}
        onOpenCategories={() => setMenuOpen(true)}
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '280px 1fr' },
          gap: 3,
          p: { xs: 2, md: 4 },
          alignItems: 'start',
        }}
      >
        <AccountSidebar current="ventas" />

        <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 3, p: { xs: 2, md: 3 } }}>
          <Typography
            variant="h4"
            sx={{ mb: 2, color: 'primary.contrastText', fontFamily: 'inherit' }}
          >
            Mis Ventas
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
            <TextField
              value={orderQuery}
              onChange={(event) => setOrderQuery(event.target.value)}
              placeholder="Número De Orden De Compra"
              inputProps={{ 'aria-label': 'Número De Orden De Compra' }}
              sx={{
                flex: '1 1 240px',
                minWidth: 220,
                '& .MuiOutlinedInput-root': { minHeight: 48, bgcolor: 'background.paper' },
              }}
            />
            <TextField
              select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              SelectProps={{ native: true }}
              inputProps={{ 'aria-label': 'Mostrar Por' }}
              sx={{
                width: { xs: '100%', sm: 280 },
                flexShrink: 0,
                '& .MuiOutlinedInput-root': { minHeight: 48, bgcolor: 'background.paper' },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Typography sx={{ color: 'text.primary', whiteSpace: 'nowrap' }}>Mostrar Por:</Typography>
                  </InputAdornment>
                ),
              }}
            >
              {periods.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </TextField>
          </Box>
          <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'primary.main' }}>
                {['N. De Orden', 'Nombre Comprador', 'Estado', 'Info'].map((header) => (
                  <TableCell key={header} sx={headerCellSx}>
                    {header}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    No Hay Resultados
                  </TableCell>
                </TableRow>
              ) : (
                visible.map((order) => (
                  <TableRow key={order.numero}>
                    <TableCell>{order.numero}</TableCell>
                    <TableCell>{order.comprador}</TableCell>
                    <TableCell>{order.estado}</TableCell>
                    <TableCell>
                        <Button
                          aria-label={`Info ${order.numero}`}
                          onClick={() => openInfo(order)}
                          sx={{ minHeight: 36, color: 'text.primary' }}
                        >
                          Info
                        </Button>
                        {order.estado !== 'Entregado' && order.estado !== 'Cancelada' ? (
                          <Button
                            aria-label={`Avanzar ${order.numero}`}
                            onClick={() => advance(order)}
                            sx={{ minHeight: 36, color: 'text.primary' }}
                          >
                            Avanzar
                          </Button>
                        ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </Box>
        </Box>
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
      <Dialog
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        fullWidth
        maxWidth="sm"
        TransitionProps={{ onExited: () => setInfoOrder(null) }}
      >
        <DialogTitle>{infoOrder ? `Orden ${infoOrder.numero}` : 'Orden'}</DialogTitle>
        <DialogContent>
          {infoOrder ? (
            <Box>
              <Typography>{`Comprador: ${infoOrder.comprador}`}</Typography>
              <Typography>{`Estado: ${infoOrder.estado}`}</Typography>
              <Typography>{`Requiere Despacho: ${infoOrder.requiereDespacho ? 'Sí' : 'No'}`}</Typography>
              <Typography>{`Productos: ${infoOrder.productos.join(', ')}`}</Typography>
              <Typography>{`Transacción: ${infoOrder.estadoTransaccion || transaccionDe(infoOrder.estado)}`}</Typography>
              <TextField
                value={courier}
                onChange={(event) => setCourier(event.target.value)}
                placeholder="Courier"
                inputProps={{ 'aria-label': 'Courier' }}
                sx={{ mt: 2, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
              />
              <TextField
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder="Número De Seguimiento"
                inputProps={{ 'aria-label': 'Número De Seguimiento' }}
                sx={{ mt: 1, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
              />
              <TextField
                value={eventText}
                onChange={(event) => setEventText(event.target.value)}
                placeholder="Nuevo Evento"
                inputProps={{ 'aria-label': 'Nuevo Evento' }}
                sx={{ mt: 1, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
              />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => infoOrder && saveTracking(infoOrder)} sx={{ minHeight: 48 }}>
            Guardar Envío
          </Button>
          <Button onClick={() => setInfoOpen(false)} sx={{ minHeight: 48 }}>
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>
      {shop?.refunds?.filter((item) => item.estado === 'Solicitada').map((item) => (
        <Box key={item.orden} sx={{ px: 4, pb: 2 }}>
          <Typography>{`Reembolso ${item.orden}: ${item.estado}`}</Typography>
          <Button aria-label={`Aprobar ${item.orden}`} onClick={() => shop.decideRefund(item.orden, 'Aprobada')}>
            Aprobar
          </Button>
          <Button aria-label={`Rechazar ${item.orden}`} onClick={() => shop.decideRefund(item.orden, 'Rechazada')}>
            Rechazar
          </Button>
        </Box>
      ))}
    </Box>
  );
}
