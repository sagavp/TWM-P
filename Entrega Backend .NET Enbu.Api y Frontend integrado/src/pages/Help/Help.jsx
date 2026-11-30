import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AccountSidebar from '../../components/organisms/AccountSidebar/AccountSidebar';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import { purchases } from '../Purchases/data/purchases';

const buttonSx = { minHeight: 44, width: 140 };
const motivos = ['Producto Defectuoso', 'No Coincide Con La Descripción', 'Arrepentimiento De Compra'];

function FieldSelect({ label, value, onChange, invalid, helperText, options, sx }) {
  return (
    <TextField
      select
      value={value}
      onChange={onChange}
      error={invalid}
      helperText={invalid ? helperText : undefined}
      SelectProps={{
        displayEmpty: true,
        renderValue: (selected) => options.find((item) => item.value === selected)?.label ?? label,
      }}
      inputProps={{ 'aria-label': label }}
      sx={{ mb: 2, minWidth: 280, ...sx }}
    >
      {options.map((item) => (
        <MenuItem key={item.value} value={item.value}>
          {item.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

export default function Help() {
  const navigate = useNavigate();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState('');
  const [orden, setOrden] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [motivo, setMotivo] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sent, setSent] = useState(false);
  const [refunds, setRefunds] = useState([]);
  const shop = useContext(ShopContext);
  const shownRefunds = shop ? shop.refunds : refunds;
  const delivered = purchases.filter((order) => order.estado === 'Entregado');
  const selected = purchases.find((order) => order.numero === orden);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function openPanel(next) {
    setPanel(next);
    setOrden('');
    setMensaje('');
    setMotivo('');
    setSubmitted(false);
    setSent(false);
  }

  function sendMessage(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!orden || !mensaje.trim() || !selected) return;
    console.log({
      tipo: 'mensaje',
      orden,
      vendedor: selected.vendedor,
      mensaje: mensaje.trim(),
    });
    api('/api/mensajes', {
      method: 'POST',
      body: JSON.stringify({ orden, vendedor: selected.vendedor, mensaje: mensaje.trim() }),
    }).catch(() => {});
    shop?.addMessage({ de: 'Cliente', para: selected.vendedor, texto: mensaje.trim(), producto: orden });
    setMensaje('');
    setSubmitted(false);
    setSent(true);
  }

  function requestRefund(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!orden || !motivo || !selected) return;
    const request = {
      orden,
      vendedor: selected.vendedor,
      motivo,
      estado: 'Solicitada',
    };
    console.log({ tipo: 'reembolso', ...request });
    api(`/api/compras/${encodeURIComponent(orden)}/devolucion`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }).catch(() => {});
    shop?.requestRefund(request);
    setRefunds((current) => [...current.filter((item) => item.orden !== orden), request]);
    setOrden('');
    setMotivo('');
    setSubmitted(false);
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif' }}>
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
        <AccountSidebar current="ayuda" />
        <Box>
          <Typography variant="h4" sx={{ mb: 3, fontFamily: 'inherit' }}>
            Centro De Ayuda
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {[
              ['chat', 'Chatear Con El Vendedor', 'Ir A Chatear Con El Vendedor'],
              ['reembolso', 'Reembolso', 'Ir A Reembolso'],
            ].map(([id, title, action]) => (
              <Box
                key={id}
                sx={{
                  width: 240,
                  minHeight: 180,
                  bgcolor: 'background.paper',
                  borderRadius: 3,
                  p: 3,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'center',
                  border: '2px solid',
                  borderColor: panel === id ? 'primary.main' : 'transparent',
                }}
              >
                <Typography variant="h6" sx={{ fontFamily: 'inherit' }}>
                  {title}
                </Typography>
                <Button variant="contained" aria-label={action} onClick={() => openPanel(id)} sx={buttonSx}>
                  Ir
                </Button>
              </Box>
            ))}
          </Box>

          {panel === 'chat' ? (
            <Box component="form" onSubmit={sendMessage} sx={{ mt: 3, maxWidth: 560 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Chatear Con El Vendedor
              </Typography>
              <FieldSelect
                label="Orden"
                value={orden}
                onChange={(event) => setOrden(event.target.value)}
                invalid={submitted && !orden}
                helperText="Elige una orden"
                options={purchases.map((order) => ({
                  value: order.numero,
                  label: `${order.numero} · ${order.vendedor}`,
                }))}
              />
              <TextField
                value={mensaje}
                onChange={(event) => setMensaje(event.target.value)}
                placeholder="Escribe Tu Mensaje"
                fullWidth
                multiline
                minRows={3}
                error={submitted && mensaje.trim() === ''}
                helperText={submitted && mensaje.trim() === '' ? 'Escribe un mensaje' : undefined}
                inputProps={{ 'aria-label': 'Escribe Tu Mensaje' }}
                sx={{ '& .MuiOutlinedInput-root': { minHeight: 48 } }}
              />
              <Button type="submit" variant="contained" sx={{ ...buttonSx, mt: 2 }}>
                Enviar
              </Button>
              {sent ? <Typography sx={{ mt: 2 }}>Mensaje Enviado</Typography> : null}
            </Box>
          ) : null}

          {panel === 'reembolso' ? (
            <Box component="form" onSubmit={requestRefund} sx={{ mt: 3, maxWidth: 560 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Reembolso
              </Typography>
              {delivered.length === 0 ? (
                <Typography>No tienes compras entregadas para reembolsar</Typography>
              ) : (
                <>
                  <FieldSelect
                    label="Orden Entregada"
                    value={orden}
                    onChange={(event) => setOrden(event.target.value)}
                    invalid={submitted && !orden}
                    helperText="Elige una orden entregada"
                    sx={{ mr: 2 }}
                    options={delivered.map((order) => ({
                      value: order.numero,
                      label: `${order.numero} · ${order.productos.join(', ')}`,
                    }))}
                  />
                  <FieldSelect
                    label="Motivo"
                    value={motivo}
                    onChange={(event) => setMotivo(event.target.value)}
                    invalid={submitted && !motivo}
                    helperText="Elige un motivo"
                    options={motivos.map((item) => ({ value: item, label: item }))}
                  />
                  <Box>
                    <Button type="submit" variant="contained" sx={buttonSx}>
                      Solicitar Reembolso
                    </Button>
                  </Box>
                </>
              )}
              {shownRefunds.map((item) => (
                <Typography key={item.orden} sx={{ mt: 2 }}>
                  {`Orden ${item.orden}: ${item.estado}`}
                </Typography>
              ))}
            </Box>
          ) : null}
        </Box>
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
    </Box>
  );
}
