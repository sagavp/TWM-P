import { useContext, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import { useNotify } from '../../context/Notification/Notification';
import { ShopContext } from '../../context/Shop/Shop';
import { api } from '../../services/api/api';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import { products } from '../Catalog/data/products';
import { getDetail } from '../Product/data/details';
import ChatPanel from './components/ChatPanel/ChatPanel';

export default function Conversation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = products.find((item) => item.id === id);
  const shop = useContext(ShopContext);
  const notify = useNotify();
  const seller = product ? getDetail(product, products).vendedor : 'Vendedor';
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState('');
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function close() {
    navigate(product ? `/producto/${product.id}` : '/catalogo');
  }

  function send() {
    if (ended) return;
    const text = draft.trim();
    if (!text && !attachment) {
      setError('Escribe Un Mensaje');
      notify.error('Escribe un mensaje antes de enviar');
      return;
    }
    const entry = { id: messages.length + 1, texto: text, archivo: attachment };
    const msgPayload = {
      tipo: 'mensaje',
      producto: product?.id || null,
      vendedor: seller,
      mensaje: text,
      archivo: attachment || null,
    };
    console.log(msgPayload);
    api('/api/mensajes', { method: 'POST', body: JSON.stringify(msgPayload) }).catch(() => {});
    setMessages((current) => [...current, entry]);
    shop?.addMessage({ de: 'Cliente', para: seller, texto: text || attachment, producto: product?.id || null });
    setDraft('');
    setAttachment('');
    setError('');
    setEmojiOpen(false);
    notify.success('Mensaje enviado con éxito');
  }

  function endConversation() {
    if (ended) return;
    console.log({
      tipo: 'conversacion',
      accion: 'terminar',
      producto: product?.id || null,
      vendedor: seller,
      mensajes: messages.length,
    });
    setEnded(true);
    setError('');
    setEmojiOpen(false);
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
      <Box sx={{ px: { xs: 2, md: 4 }, pb: 4 }}>
        <ChatPanel
          messages={messages}
          draft={draft}
          attachment={attachment}
          ended={ended}
          error={error}
          emojiOpen={emojiOpen}
          onDraftChange={(value) => {
            setDraft(value);
            if (error) setError('');
          }}
          onSend={send}
          onClose={close}
          onEnd={endConversation}
          onAttach={setAttachment}
          onToggleEmoji={() => setEmojiOpen((open) => !open)}
          onPickEmoji={(emoji) => {
            setDraft((current) => `${current}${emoji}`);
            setEmojiOpen(false);
          }}
        />
      </Box>
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
    </Box>
  );
}
