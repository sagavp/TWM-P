import { Link as RouterLink, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { formatPickupLine, pickupDate } from './pickupDate/pickupDate';

function orderDate(value) {
  if (!value) return pickupDate();
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export default function PurchaseDone() {
  const location = useLocation();
  const order = location.state || {};
  const nombre = order.nombre || 'Cliente';
  const correo = order.correo || 'cliente@enbu.cl';
  const delivery = order.retiro === 'Despacho A Domicilio';
  const when = formatPickupLine(orderDate(order.fecha), delivery);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif',
      }}
    >
      <Box component="header" sx={{ bgcolor: 'primary.main', color: '#FFFFFF', px: { xs: 2, md: 4 }, py: 2.5 }}>
        <Typography component="h1" sx={{ color: '#FFFFFF', fontWeight: 500, fontSize: '1.45rem' }}>
          Confirmación De Compra
        </Typography>
      </Box>
      <Box
        sx={{
          width: { xs: 'calc(100% - 32px)', md: 720 },
          minHeight: 320,
          mx: 'auto',
          mt: { xs: 4, md: 8 },
          bgcolor: '#E6E6E6',
          px: { xs: 3, md: 6 },
          py: { xs: 5, md: 7 },
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 4,
        }}
      >
        <Typography sx={{ fontSize: '1.15rem' }}>{`¡${nombre}, Recibimos Tu Solicitud De Compra!`}</Typography>
        <Typography sx={{ color: 'primary.main', fontSize: '1.15rem' }}>{when}</Typography>
        <Box>
          <Typography sx={{ fontSize: '1.15rem', mb: 1.5 }}>
            {`Te Enviaremos Los Detalles Y Avances Al Correo ${correo}`}
          </Typography>
          <Button component={RouterLink} to="/mis-compras" variant="contained" sx={{ minHeight: 40, px: 3 }}>
            Ir A Mis Compras
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
