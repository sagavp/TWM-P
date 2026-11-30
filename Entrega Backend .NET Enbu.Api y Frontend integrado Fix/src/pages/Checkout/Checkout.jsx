import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputBase from '@mui/material/InputBase';
import Radio from '@mui/material/Radio';
import Typography from '@mui/material/Typography';
import { lineTotal, useCart } from '../../context/Cart/Cart';
import { useNotify } from '../../context/Notification/Notification';
import { PeopleContext, isAdult } from '../../context/People/People';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import { comunasOf, productWeightKg, shippingCost, zones } from '../../utils/shipping/shipping';
import { ivaLabel, taxParts } from '../../utils/tax/tax';
import { formatCartPrice } from '../Cart/formatCartPrice/formatCartPrice';

const pickupOptions = ['Retiro En Tienda', 'Punto Enbu Centro', 'Despacho A Domicilio'];
const paymentMethods = ['Tarjeta', 'Transferencia', 'Onepay'];

const cardSx = {
  bgcolor: '#FFFFFF',
  borderRadius: '16px',
  px: { xs: 2, md: 3 },
  py: 2.5,
};

const fieldSx = {
  bgcolor: '#D5D5D5',
  borderRadius: 999,
  px: 2,
  height: 36,
  width: { xs: '100%', sm: 260 },
  fontFamily: 'inherit',
};

export default function Checkout() {
  const navigate = useNavigate();
  const cart = useCart();
  const notify = useNotify();
  const [point, setPoint] = useState('');
  const [pickup, setPickup] = useState('');
  const [method, setMethod] = useState('');
  const [digits, setDigits] = useState('');
  const [transferCode, setTransferCode] = useState('');
  const [region, setRegion] = useState('');
  const [comuna, setComuna] = useState('');
  const [errors, setErrors] = useState({});
  const people = useContext(PeopleContext);
  const shop = useContext(ShopContext);
  const productsTotal = cart.lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const delivery = pickup === 'Despacho A Domicilio';
  const weight = cart.lines.reduce((sum, line) => sum + productWeightKg(line.productId) * line.quantity, 0);
  const freight = delivery && region ? shippingCost(region, weight) : 0;
  const total = productsTotal + freight;
  const { neto, iva } = taxParts(total);

  function pay() {
    const next = {};
    if (cart.lines.length === 0) next.carro = 'Agrega Un Producto Para Continuar';
    if (!point.trim()) next.point = 'Indica El Punto De Entrega';
    if (!pickup) next.pickup = 'Elige Dónde Retirar El Producto';
    if (!method) next.method = 'Elige El Método De Pago';
    if (method === 'Tarjeta' && !/^\d{4}$/.test(digits)) next.digits = 'Ingresa Los Últimos 4 Dígitos';
    if (method === 'Transferencia' && transferCode.trim().length < 4) next.transfer = 'Ingresa El Código De Transferencia';
    if (delivery && !region) next.region = 'Elige La Región De Destino';
    if (delivery && !comuna) next.comuna = 'Elige La Comuna De Destino';
    if (people?.currentUser && !isAdult(people.currentUser.fechaNacimiento) && cart.lines.some((line) => line.restriccionEdad)) {
      next.edad = 'Hay Un Servicio Restringido Para Mayores De Edad';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      notify.error(Object.values(next)[0]);
      return;
    }

    const payload = {
      tipo: 'pago',
      fecha: new Date().toISOString().slice(0, 10),
      puntoDeEntrega: point.trim(),
      retiro: pickup,
      medio: method,
      ultimosDigitos: method === 'Tarjeta' ? digits : null,
      codigoTransferencia: method === 'Transferencia' ? transferCode.trim() : null,
      envio: freight,
      productos: cart.lines.map((line) => ({
        producto: line.productId,
        nombre: line.name,
        color: line.color || null,
        talla: line.talla || null,
        cantidad: line.quantity,
        precio: line.unitPrice,
        total: lineTotal(line),
      })),
      neto,
      iva,
      total,
    };
    console.log(payload);
    api('/api/compras', { method: 'POST', body: JSON.stringify(payload) }).catch(() => {});
    cart.lines.forEach((line) => {
      shop?.take(`${line.productId}|${line.talla || ''}|${line.color || ''}`, line.quantity, Number(line.stock) || line.quantity);
    });
    cart.clear?.();
    notify.success('Compra procesada con éxito');
    navigate('/compra-terminada', {
      state: {
        nombre: people?.currentUser?.nombre || 'Cliente',
        correo: people?.currentUser?.correo || 'cliente@enbu.cl',
        retiro: pickup,
      },
    });
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif',
      }}
    >
      <Box component="header" sx={{ bgcolor: 'primary.main', color: '#FFFFFF', px: { xs: 2, md: 4 }, py: 2 }}>
        <Typography component="h1" sx={{ color: '#FFFFFF', fontWeight: 500, fontSize: '1.35rem' }}>
          Confirma Y Paga Tu Compra
        </Typography>
      </Box>

      <Box sx={{ maxWidth: 980, mx: 'auto', px: { xs: 2, md: 3 }, py: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box sx={cardSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Typography>Punto De Entrega:</Typography>
            <InputBase
              value={point}
              onChange={(event) => setPoint(event.target.value)}
              inputProps={{ 'aria-label': 'Punto De Entrega' }}
              sx={fieldSx}
            />
          </Box>
          {errors.point ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.point}
            </Typography>
          ) : null}
        </Box>

        <Box sx={cardSx}>
          <Typography sx={{ mb: 1.5 }}>Mejores Opciones De Entrega:</Typography>
          <Box sx={{ borderBottom: '1px solid #222', width: '72%', mb: 2.5 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Typography>Retirar El Producto:</Typography>
            <Box
              component="select"
              value={pickup}
              onChange={(event) => setPickup(event.target.value)}
              aria-label="Retirar El Producto"
              sx={{ ...fieldSx, border: 'none' }}
            >
              <option value="">Seleccione</option>
              {pickupOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Box>
          </Box>
          {delivery ? (
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 2 }}>
              <Box
                component="select"
                aria-label="Región"
                value={region}
                onChange={(event) => {
                  setRegion(event.target.value);
                  setComuna('');
                }}
                sx={{ ...fieldSx, border: 'none' }}
              >
                <option value="">Región</option>
                {zones.map((zone) => (
                  <option key={zone.region} value={zone.region}>
                    {zone.region}
                  </option>
                ))}
              </Box>
              <Box
                component="select"
                aria-label="Comuna"
                value={comuna}
                onChange={(event) => setComuna(event.target.value)}
                sx={{ ...fieldSx, border: 'none' }}
              >
                <option value="">Comuna</option>
                {comunasOf(region).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Box>
            </Box>
          ) : null}
          {errors.region || errors.comuna ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.region || errors.comuna}
            </Typography>
          ) : null}
          {errors.pickup ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.pickup}
            </Typography>
          ) : null}
        </Box>

        <Box sx={cardSx}>
          <Typography sx={{ mb: 1 }}>Método De Pago:</Typography>
          {paymentMethods.map((item) => (
            <FormControlLabel
              key={item}
              sx={{ ml: 2, display: 'flex' }}
              control={
                <Radio
                  checked={method === item}
                  onChange={() => setMethod(item)}
                  icon={<Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: '#D0D0D0' }} />}
                  checkedIcon={
                    <Box
                      sx={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        bgcolor: '#FFFFFF',
                        border: '6px solid',
                        borderColor: 'primary.main',
                      }}
                    />
                  }
                />
              }
              label={item}
            />
          ))}
          {method === 'Tarjeta' ? (
            <InputBase
              value={digits}
              onChange={(event) => setDigits(event.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Últimos 4 Dígitos"
              inputProps={{ 'aria-label': 'Últimos 4 Dígitos', inputMode: 'numeric', maxLength: 4 }}
              sx={{ ...fieldSx, mt: 1 }}
            />
          ) : null}
          {method === 'Transferencia' ? (
            <InputBase
              value={transferCode}
              onChange={(event) => setTransferCode(event.target.value)}
              placeholder="Código De Transferencia"
              inputProps={{ 'aria-label': 'Código De Transferencia' }}
              sx={{ ...fieldSx, mt: 1 }}
            />
          ) : null}
          {errors.digits || errors.transfer ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.digits || errors.transfer}
            </Typography>
          ) : null}
          {errors.method ? (
            <Typography color="error" variant="body2">
              {errors.method}
            </Typography>
          ) : null}
        </Box>

        <Box sx={cardSx}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 1 }}>
            <Typography>Productos:</Typography>
            <Typography>{formatCartPrice(productsTotal)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 1 }}>
            <Typography>Envío:</Typography>
            <Typography>{formatCartPrice(freight)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 1 }}>
            <Typography>Neto (Sin IVA):</Typography>
            <Typography>{formatCartPrice(neto)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 1 }}>
            <Typography>{`${ivaLabel()}:`}</Typography>
            <Typography>{formatCartPrice(iva)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Total:</Typography>
            <Typography sx={{ fontWeight: 700 }}>{formatCartPrice(total)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <Button variant="contained" onClick={pay} sx={{ minHeight: 44, px: 4 }}>
              Pagar Ahora
            </Button>
            {errors.edad ? (
              <Typography color="error" variant="body2">
                {errors.edad}
              </Typography>
            ) : null}
            {errors.carro ? (
              <Typography color="error" variant="body2">
                {errors.carro}
              </Typography>
            ) : null}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
