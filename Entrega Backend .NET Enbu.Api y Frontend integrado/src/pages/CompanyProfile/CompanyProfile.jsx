import { useContext } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { ShopContext } from '../../context/Shop/Shop';
import AuthHeader from '../../components/organisms/AuthHeader/AuthHeader';
import CompanyProfileForm from './components/CompanyProfileForm/CompanyProfileForm';

export default function CompanyProfile() {
  const shop = useContext(ShopContext);
  const reviews = shop?.reviews ?? [];
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AuthHeader />
      <Box sx={{ position: 'relative', px: 3, pt: 4, pb: 6 }}>
        <IconButton
          component={RouterLink}
          to="/catalogo"
          aria-label="Volver"
          sx={{
            position: 'absolute',
            left: { xs: 16, md: 40 },
            top: 32,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            '&:hover': { bgcolor: 'primary.dark' },
          }}
        >
          <ArrowBack />
        </IconButton>
        <Typography variant="h4" align="center" sx={{ mb: 4 }}>
          Perfil De Empresa
        </Typography>
        <CompanyProfileForm />
        {reviews.length ? (
          <Box sx={{ maxWidth: 592, mx: 'auto', mt: 4 }}>
            <Typography variant="h5" sx={{ mb: 2 }}>
              Reseñas De Clientes
            </Typography>
            {reviews.map((review) => (
              <Typography key={`${review.orden}-${review.comentario}`} sx={{ mb: 1 }}>
                {`${review.vendedor}: ${review.estrellas} estrellas. ${review.comentario}`}
              </Typography>
            ))}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
