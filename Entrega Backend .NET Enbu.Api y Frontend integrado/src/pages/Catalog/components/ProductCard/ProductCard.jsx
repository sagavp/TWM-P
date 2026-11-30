import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Star from '@mui/icons-material/Star';
import StarBorder from '@mui/icons-material/StarBorder';

export function formatPrice(value) {
  return `$ ${value.toLocaleString('es-CL')}`;
}

export default function ProductCard({ product, favorite = false, onToggleFavorite }) {
  return (
    <Card sx={{ height: '100%', borderRadius: 2, boxShadow: 'none', position: 'relative' }}>
      {onToggleFavorite ? (
        <IconButton
          aria-label={favorite ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`}
          onClick={() => onToggleFavorite(product)}
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            bgcolor: 'background.paper',
            color: favorite ? 'primary.main' : 'text.primary',
            '&:hover': { bgcolor: 'background.paper' },
          }}
        >
          {favorite ? <Star /> : <StarBorder />}
        </IconButton>
      ) : null}
      <Box
        component={RouterLink}
        to={`/producto/${product.id}`}
        sx={{ color: 'inherit', textDecoration: 'none', display: 'block' }}
      >
      <CardMedia
        component="img"
        image={product.image}
        alt={product.name}
        sx={{ height: 180, objectFit: 'cover', bgcolor: 'divider' }}
      />
      <CardContent>
        <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{product.name}</Typography>
        {product.listPrice ? (
          <Typography sx={{ textDecoration: 'line-through', color: 'text.secondary' }}>
            {formatPrice(product.listPrice)}
          </Typography>
        ) : null}
        <Typography>{formatPrice(product.price)}</Typography>
      </CardContent>
      </Box>
    </Card>
  );
}
