import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { lineTotal, useCart } from '../../context/Cart/Cart';
import { useFavorites } from '../../context/Favorites/Favorites';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import CartLine from './components/CartLine/CartLine';
import CartSummary from './components/CartSummary/CartSummary';

const cardSx = {
  bgcolor: '#E8E8E8',
  borderRadius: '24px',
  px: { xs: 2, md: 3 },
  py: 3,
};

export default function Cart() {
  const navigate = useNavigate();
  const cart = useCart();
  const favorites = useFavorites();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const total = cart.lines.reduce((sum, line) => sum + lineTotal(line), 0);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function changeQuantity(line, quantity) {
    if (quantity < 1) return;
    console.log({
      carro: line.productId,
      nombre: line.name,
      color: line.color || null,
      cantidad: quantity,
      precio: line.unitPrice,
    });
    cart.setQuantity(line.id, quantity);
  }

  function changeColor(line, color) {
    const option = (line.colors || []).find((item) => item.label === color);
    console.log({
      carro: line.productId,
      nombre: line.name,
      color,
      cantidad: line.quantity,
      precio: option ? option.price : line.unitPrice,
    });
    cart.setColor(line.id, color);
  }

  function removeLine(line) {
    console.log({ carro: line.productId, nombre: line.name, eliminado: true });
    cart.remove(line.id);
  }

  function pay() {
    if (cart.lines.length === 0) {
      setError('Agrega Un Producto Para Continuar');
      return;
    }
    setError('');
    navigate('/pago');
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
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 340px' },
          gap: 3,
          p: { xs: 2, md: 4 },
          alignItems: 'start',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {cart.lines.length === 0 ? (
            <Box sx={cardSx}>
              <Typography>Tu Carro Está Vacío</Typography>
            </Box>
          ) : (
            cart.lines.map((line) => (
              <CartLine
                key={line.id}
                line={line}
                favorite={favorites.has(line.productId)}
                onQuantity={(_, quantity) => changeQuantity(line, quantity)}
                onColor={(_, color) => changeColor(line, color)}
                onRemove={() => removeLine(line)}
                onToggleFavorite={() => favorites.toggle({ id: line.productId, name: line.name })}
              />
            ))
          )}
        </Box>
        <CartSummary total={total} error={error} onPay={pay} />
      </Box>
      <CategoryMenu
        open={menuOpen}
        selectedId={null}
        onClose={() => setMenuOpen(false)}
        onSelect={() => setMenuOpen(false)}
      />
    </Box>
  );
}
