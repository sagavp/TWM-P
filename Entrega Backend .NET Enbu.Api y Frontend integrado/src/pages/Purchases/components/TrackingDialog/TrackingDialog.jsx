import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import Close from '@mui/icons-material/Close';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import logo from '../../../../assets/logo.png';

const previewCount = 4;

export default function TrackingDialog({ shipment, onClose }) {
  const [shown, setShown] = useState(previewCount);
  const events = shipment?.eventos || [];

  useEffect(() => {
    setShown(previewCount);
  }, [shipment]);
  const visible = events.slice(0, shown);
  const hasMore = shown < events.length;

  return (
    <Dialog
      open={Boolean(shipment)}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ sx: { borderRadius: '18px', overflow: 'hidden' } }}
    >
      <Box
        sx={{
          bgcolor: 'primary.main',
          color: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          px: 2,
          py: 1.5,
        }}
      >
        <Box sx={{ flex: 1 }} />
        <Box
          component="img"
          src={logo}
          alt="Enbu"
          sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: '#FFFFFF' }}
        />
        <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <IconButton aria-label="Cerrar Seguimiento" onClick={onClose} sx={{ color: '#FFFFFF' }}>
            <Close sx={{ fontSize: 32 }} />
          </IconButton>
        </Box>
      </Box>
      {shipment ? (
        <Box sx={{ px: { xs: 2, sm: 4 }, pt: 3, pb: 3 }}>
          <Typography align="center" sx={{ fontWeight: 600, fontSize: '1.15rem' }}>
            {`Seguimiento De Envío ${shipment.numero}`}
          </Typography>
          <Typography align="center" sx={{ fontWeight: 600, fontSize: '1.15rem', mt: 1, mb: 2 }}>
            {`Courier Asignado: ${shipment.courier}`}
          </Typography>
          <Box sx={{ bgcolor: 'primary.main', color: '#FFFFFF', borderRadius: '18px', p: { xs: 2, sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5 }}>
              <LocalShippingOutlined sx={{ fontSize: 46 }} />
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
                  {`Entrega Estimada: ${shipment.entrega}`}
                </Typography>
                <Typography>{`Destino: ${shipment.destino}`}</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, pl: 1 }}>
              {visible.map((event) => (
                <Box key={`${event.texto}-${event.cuando}`} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <CheckCircleOutline />
                  <Typography>{`${event.texto}, ${event.cuando}`}</Typography>
                </Box>
              ))}
            </Box>
            {hasMore ? (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                <IconButton
                  aria-label="Ver Más Del Envío"
                  onClick={() => setShown(events.length)}
                  sx={{ color: '#FFFFFF' }}
                >
                  <KeyboardArrowDown sx={{ fontSize: 32 }} />
                </IconButton>
              </Box>
            ) : null}
          </Box>
        </Box>
      ) : null}
    </Dialog>
  );
}
