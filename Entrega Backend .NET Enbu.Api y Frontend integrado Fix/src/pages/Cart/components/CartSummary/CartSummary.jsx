import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import { ivaLabel, taxParts } from '../../../../utils/tax/tax';
import { formatCartPrice } from '../../formatCartPrice/formatCartPrice';

export default function CartSummary({ total, error, onPay }) {
  const { neto, iva } = taxParts(total);
  return (
    <Box sx={{ bgcolor: '#E8E8E8', borderRadius: '24px', p: { xs: 2, md: 3 } }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 2 }}>
        Resumen De Tu Compra
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 1 }}>
        <Typography>Subtotal (Sin IVA):</Typography>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.75 }}>
        <Button
          variant="contained"
          onClick={onPay}
          sx={{ minHeight: 42, px: 3, fontSize: '0.98rem' }}
        >
          Proceder Con El Pago
        </Button>
        <Typography variant="body2">El Pago Es 100% Seguro</Typography>
        {error ? (
          <Typography color="error" variant="body2">
            {error}
          </Typography>
        ) : null}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 3.5 }}>
        <LocalShippingOutlined aria-hidden="true" />
        <Typography>
          Calcularemos El Envío En El
          <br />
          Siguiente Paso
        </Typography>
      </Box>
    </Box>
  );
}
