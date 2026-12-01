import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { api } from '../../services/api/api';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';

export default function Inbox() {
  const navigate = useNavigate();
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    api('/api/mensajes')
      .then((rows) => {
        setMessages(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        setMessages([]);
      });
  }, []);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif' }}>
      <StoreHeader
        query={catalogQuery}
        onQueryChange={setCatalogQuery}
        onSearchSubmit={searchCatalog}
        onOpenCategories={() => setMenuOpen(true)}
      />
      <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, md: 4 } }}>
        <Typography variant="h4" sx={{ mb: 3 }}>
          Mensajes
        </Typography>
        {messages.length === 0 ? (
          <Typography>No Hay Conversaciones</Typography>
        ) : (
          messages.map((message) => (
            <Box key={message.id} sx={{ bgcolor: '#FFFFFF', borderRadius: '16px', p: 2, mb: 2 }}>
              <Typography sx={{ fontWeight: 700 }}>{`${message.de} → ${message.para}`}</Typography>
              <Typography>{message.texto}</Typography>
            </Box>
          ))
        )}
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
    </Box>
  );
}
