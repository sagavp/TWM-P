import { useContext, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useNotify } from '../../context/Notification/Notification';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import { sanitizeCleanText } from '../../utils/validators/validators';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import { purchases } from '../Purchases/data/purchases';
import StarRating from './components/StarRating/StarRating';

export default function Review() {
  const { numero } = useParams();
  const navigate = useNavigate();
  const order = purchases.find((item) => item.numero === numero);
  const shop = useContext(ShopContext);
  const notify = useNotify();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function save() {
    if (saved) return;
    const next = {};
    if (stars < 1) next.stars = 'Elige Una Calificación';
    if (!comment.trim()) next.comment = 'Escribe Tu Reseña';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      notify.error(Object.values(next)[0]);
      return;
    }

    const review = {
      tipo: 'resena',
      orden: order?.numero || numero || null,
      vendedor: order?.vendedor || null,
      productos: order?.productos || [],
      estrellas: stars,
      comentario: comment.trim(),
    };
    console.log(review);
    api('/api/resenas', { method: 'POST', body: JSON.stringify(review) }).catch(() => {});
    shop?.addReview(review);
    setSaved(true);
    notify.success('Reseña guardada con éxito');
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
      <Box sx={{ px: 2, pt: { xs: 4, md: 7 }, pb: 6 }}>
        <Box
          sx={{
            width: { xs: '100%', sm: 480 },
            mx: 'auto',
            bgcolor: '#E4E4E4',
            borderRadius: '18px',
            px: { xs: 2.5, sm: 4 },
            py: 4,
          }}
        >
          <Typography align="center" sx={{ fontWeight: 600, fontSize: '1.6rem', mb: 3 }}>
            Calificar
          </Typography>
          <StarRating value={stars} onChange={setStars} />
          {errors.stars ? (
            <Typography align="center" color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.stars}
            </Typography>
          ) : null}
          <Typography align="center" sx={{ fontWeight: 600, fontSize: '1.45rem', mt: 4, mb: 2 }}>
            Deja Tu Reseña:
          </Typography>
          <Box
            component="textarea"
            value={comment}
            onChange={(event) => setComment(sanitizeCleanText(event.target.value, 200))}
            placeholder="Texto......"
            aria-label="Deja Tu Reseña"
            rows={5}
            sx={{
              width: '100%',
              boxSizing: 'border-box',
              border: 'none',
              borderRadius: '16px',
              bgcolor: '#FFF7F7',
              p: 2,
              fontFamily: 'inherit',
              fontSize: '1.05rem',
              resize: 'vertical',
              outline: 'none',
            }}
          />
          {errors.comment ? (
            <Typography color="error" variant="body2" sx={{ mt: 1 }}>
              {errors.comment}
            </Typography>
          ) : null}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 4, mt: 4 }}>
          <Button component={RouterLink} to="/mis-compras" variant="contained" sx={{ minHeight: 48, px: 4 }}>
            Volver
          </Button>
          <Button variant="contained" onClick={save} disabled={saved} sx={{ minHeight: 48, px: 4 }}>
            Guardar
          </Button>
        </Box>
        {saved ? (
          <Typography align="center" sx={{ mt: 2 }}>
            Reseña Guardada
          </Typography>
        ) : null}
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
    </Box>
  );
}
