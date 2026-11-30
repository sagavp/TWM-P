import { useContext, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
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
import ShoppingBagOutlined from '@mui/icons-material/ShoppingBagOutlined';
import AccountSidebar from '../../components/organisms/AccountSidebar/AccountSidebar';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import { useNotify } from '../../context/Notification/Notification';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import TrackingDialog from './components/TrackingDialog/TrackingDialog';
import { purchases } from './data/purchases';

const headerCellSx = { fontWeight: 700, color: 'primary.contrastText', bgcolor: 'primary.main' };

const periods = [
  { value: 'mes', label: 'Último Mes' },
  { value: 'tres', label: 'Últimos 3 Meses' },
  { value: 'anio', label: 'Este Año' },
  { value: 'todas', label: 'Todas' },
];

const emptyByPeriod = {
  mes: 'No has realizado compras el último mes',
  tres: 'No has realizado compras en los últimos 3 meses',
  anio: 'No has realizado compras este año',
  todas: 'No has realizado compras',
};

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

export default function Purchases() {
  const navigate = useNavigate();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [period, setPeriod] = useState('mes');
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOrder, setInfoOrder] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [tracking, setTracking] = useState(null);
  const shop = useContext(ShopContext);
  const notify = useNotify();
  const [localPurchases, setLocalPurchases] = useState(purchases);
  const [remotePurchases, setRemotePurchases] = useState([]);

  useEffect(() => {
    api('/api/compras')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length) setRemotePurchases(rows);
      })
      .catch(() => {});
  }, []);

  const baseList = shop ? shop.purchases : localPurchases;
  const list = useMemo(() => {
    if (!remotePurchases.length) return baseList;
    const seen = new Set(remotePurchases.map((item) => String(item.numero)));
    return [...remotePurchases, ...baseList.filter((item) => !seen.has(String(item.numero)))];
  }, [baseList, remotePurchases]);

  const visible = useMemo(() => {
    const text = orderQuery.trim().toLowerCase();
    const start = period === 'todas' ? null : periodStart(period);
    return list.filter((order) => {
      const inPeriod = !start || order.fecha >= start;
      const matches = !text || order.numero.toLowerCase().includes(text);
      return inPeriod && matches;
    });
  }, [list, orderQuery, period]);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function openInfo(order) {
    console.log(order);
    setInfoOrder(order);
    setInfoOpen(true);
  }

  function cancel(order) {
    if (order.estadoTransaccion !== 'Pendiente') return;
    console.log({ tipo: 'cancelacion', orden: order.numero, estado: 'Cancelada' });
    const prevEstado = order.estado;
    const prevTransaccion = order.estadoTransaccion;
    const markCancelled = (list) =>
      list.map((item) =>
        item.numero === order.numero ? { ...item, estado: 'Cancelada', estadoTransaccion: 'Cancelada' } : item,
      );
    setRemotePurchases(markCancelled);
    if (shop) shop.cancelPurchase(order.numero);
    else setLocalPurchases(markCancelled);

    if (/^\d+$/.test(String(order.numero))) {
      api(`/api/compras/${order.numero}/cancelar`, { method: 'PUT' })
        .then(() => {
          notify.success(`Orden #${order.numero} cancelada`);
        })
        .catch((err) => {
          const revert = (list) =>
            list.map((item) =>
              item.numero === order.numero ? { ...item, estado: prevEstado, estadoTransaccion: prevTransaccion } : item,
            );
          setRemotePurchases(revert);
          if (!shop) setLocalPurchases(revert);
          notify.error(err?.message || 'No se pudo cancelar la orden');
        });
    } else {
      notify.success(`Orden #${order.numero} cancelada`);
    }
  }

  function openTracking(order) {
    console.log({
      tipo: 'seguimiento',
      orden: order.numero,
      envio: order.seguimiento.numero,
      courier: order.seguimiento.courier,
      destino: order.seguimiento.destino,
    });
    setTracking(order.seguimiento);
  }

  const emptyMessage = orderQuery.trim() ? 'No hay resultados' : emptyByPeriod[period];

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
        <AccountSidebar current="compras" />
        <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 3, p: { xs: 2, md: 3 } }}>
          <Typography variant="h4" sx={{ mb: 2, color: 'primary.contrastText', fontFamily: 'inherit' }}>
            Mis Compras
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
          {visible.length === 0 ? (
            <Box sx={{ py: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <ShoppingBagOutlined sx={{ fontSize: 72 }} />
              <Typography>{emptyMessage}</Typography>
            </Box>
          ) : (
            <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden' }}>
              <Table>
                <TableHead>
                  <TableRow>
                    {['N. De Orden', 'Nombre Vendedor', 'Estado', 'Info'].map((header) => (
                      <TableCell key={header} sx={headerCellSx}>
                        {header}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visible.map((order) => (
                    <TableRow key={order.numero}>
                      <TableCell>{order.numero}</TableCell>
                      <TableCell>{order.vendedor}</TableCell>
                      <TableCell>{`${order.estado} · ${order.estadoTransaccion || (order.estado === 'Entregado' ? 'Completada' : 'Pendiente')}`}</TableCell>
                      <TableCell>
                        <Button
                          aria-label={`Info ${order.numero}`}
                          onClick={() => openInfo(order)}
                          sx={{ minHeight: 36, color: 'text.primary' }}
                        >
                          Info
                        </Button>
                        {(order.estadoTransaccion || (order.estado === 'Entregado' ? 'Completada' : 'Pendiente')) === 'Pendiente' ? (
                          <Button
                            aria-label={`Cancelar ${order.numero}`}
                            onClick={() => cancel(order)}
                            sx={{ minHeight: 36, color: 'text.primary' }}
                          >
                            Cancelar
                          </Button>
                        ) : null}
                        {order.estado === 'Entregado' ? (
                          <Button
                            component={RouterLink}
                            to={`/calificar/${order.numero}`}
                            aria-label={`Calificar ${order.numero}`}
                            sx={{ minHeight: 36, color: 'text.primary' }}
                          >
                            Calificar
                          </Button>
                        ) : null}
                        {order.seguimiento ? (
                          <Button
                            aria-label={`Seguimiento ${order.numero}`}
                            onClick={() => openTracking(order)}
                            sx={{ minHeight: 36, color: 'text.primary' }}
                          >
                            Seguimiento
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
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
              <Typography>{`Vendedor: ${infoOrder.vendedor}`}</Typography>
              <Typography>{`Estado: ${infoOrder.estado}`}</Typography>
              <Typography>{`Requiere Despacho: ${infoOrder.requiereDespacho ? 'Sí' : 'No'}`}</Typography>
              <Typography>{`Productos: ${infoOrder.productos.join(', ')}`}</Typography>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setInfoOpen(false)} sx={{ minHeight: 48 }}>
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>
      <TrackingDialog shipment={tracking} onClose={() => setTracking(null)} />
    </Box>
  );
}
