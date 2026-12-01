import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import StarBorder from '@mui/icons-material/StarBorder';
import AccountSidebar from '../../components/organisms/AccountSidebar/AccountSidebar';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { useFavorites } from '../../context/Favorites/Favorites';
import { api } from '../../services/api/api';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import ProductCard from '../Catalog/components/ProductCard/ProductCard';
import { toStoreProduct } from '../Catalog/data/remoteProducts';

export default function Favorites() {
  const navigate = useNavigate();
  const { ids, has, toggle, refresh } = useFavorites();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState([]);

  useEffect(() => {
    refresh?.();
    api('/api/productos')
      .then((rows) => {
        setCatalogProducts(Array.isArray(rows) ? rows.map(toStoreProduct).filter((p) => p.name) : []);
      })
      .catch(() => {
        setCatalogProducts([]);
      });
  }, [refresh]);

  const saved = useMemo(() => catalogProducts.filter((product) => ids.includes(product.id)), [catalogProducts, ids]);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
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
        <AccountSidebar current="favoritos" />
        <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 3, p: { xs: 2, md: 3 } }}>
          <Typography variant="h4" sx={{ mb: 2, color: 'primary.contrastText', fontFamily: 'inherit' }}>
            Favoritos
          </Typography>
          {saved.length === 0 ? (
            <Box sx={{ py: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <StarBorder sx={{ fontSize: 72 }} />
              <Typography>Todavía no tienes productos favoritos</Typography>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
              }}
            >
              {saved.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  favorite={has(product.id)}
                  onToggleFavorite={toggle}
                />
              ))}
            </Box>
          )}
        </Box>
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
    </Box>
  );
}
