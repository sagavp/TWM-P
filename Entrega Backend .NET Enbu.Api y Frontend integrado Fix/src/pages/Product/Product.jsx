import { useContext, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import StoreHeader from '../../components/organisms/StoreHeader/StoreHeader';
import { useCart } from '../../context/Cart/Cart';
import { useFavorites } from '../../context/Favorites/Favorites';
import { useNotify } from '../../context/Notification/Notification';
import { PeopleContext, isAdult } from '../../context/People/People';
import { ShopContext } from '../../context/Shop/Shop';
import CategoryMenu from '../Catalog/components/CategoryMenu/CategoryMenu';
import ProductCard, { formatPrice } from '../Catalog/components/ProductCard/ProductCard';
import { products } from '../Catalog/data/products';
import { listings } from '../Management/data/listings';
import { offerForName, todayIso } from '../../utils/offers/offers';
import { sanitizeCleanText } from '../../utils/validators/validators';
import { api } from '../../services/api/api';
import { toStoreProduct } from '../Catalog/data/remoteProducts';
import { getDetail, optionValues, variantRows } from './data/details';

const buttonSx = { minHeight: 44 };

export default function Product() {
  const { id } = useParams();
  const navigate = useNavigate();
  const favorites = useFavorites();
  const cart = useCart();
  const notify = useNotify();
  const people = useContext(PeopleContext);
  const shop = useContext(ShopContext);
  const localProduct = products.find((item) => item.id === id);
  const [remoteProduct, setRemoteProduct] = useState(null);
  const [loadingRemote, setLoadingRemote] = useState(
    () => /^(producto|servicio)-\d+$/.test(id || '') && !products.some((item) => item.id === id),
  );
  const product = localProduct || remoteProduct;
  const detail = useMemo(() => (product ? getDetail(product, products) : null), [product]);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [talla, setTalla] = useState('');
  const [color, setColor] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [tab, setTab] = useState(0);
  const [preguntas, setPreguntas] = useState(() => detail?.preguntas || []);
  const [resenas, setResenas] = useState(() => detail?.resenas || []);
  const [pregunta, setPregunta] = useState('');
  const [respuesta, setRespuesta] = useState('');
  const [comentario, setComentario] = useState('');
  const [estrellas, setEstrellas] = useState('5');
  const [notice, setNotice] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setRemoteProduct(null);
    if (products.some((item) => item.id === id) || !/^(producto|servicio)-\d+$/.test(id || '')) return undefined;
    let active = true;
    setLoadingRemote(true);
    api(`/api/productos/${id}`)
      .then((row) => {
        if (active && row) setRemoteProduct(toStoreProduct(row));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    const current = localProduct || remoteProduct;
    const next = current ? getDetail(current, products) : null;
    setPreguntas(next?.preguntas || []);
    setResenas(next?.resenas || []);
    setTalla('');
    setColor('');
    setCantidad(1);
    setTab(0);
    setSubmitted(false);
  }, [id, localProduct, remoteProduct]);

  const rows = detail?.variantes ? variantRows(detail.variantes, talla, color) : [];
  const tallas = detail?.variantes ? optionValues(detail.variantes, 'talla') : [];
  const colores = detail?.variantes ? optionValues(detail.variantes, 'color', { talla }) : [];
  const stockKey = `${product?.id || ''}|${talla}|${color}`;
  const fallbackStock = detail?.variantes ? rows.reduce((sum, row) => sum + row.stock, 0) : detail?.stock || 0;
  const stock = shop ? shop.available(stockKey, fallbackStock) : fallbackStock;
  const offer = product ? offerForName(product.name, listings, todayIso()) : null;
  const chosen = detail?.variantes ? rows.length === 1 && (!tallas.length || talla) && (!colores.length || color) : true;
  const price = chosen && detail?.variantes && rows[0] ? rows[0].price : product?.price;
  const missingVariant = submitted && detail?.variantes && !chosen;
  const badQuantity = submitted && (!Number.isInteger(Number(cantidad)) || Number(cantidad) < 1 || Number(cantidad) > stock);
  const related = (detail?.relacionados || []).map((itemId) => products.find((item) => item.id === itemId)).filter(Boolean);
  const canAnswerQuestions = !people || people.currentRole === 'emprendedor' || people.currentRole === 'administrador';

  function searchCatalog() {
    const text = catalogQuery.trim();
    navigate(text ? `/catalogo?buscar=${encodeURIComponent(text)}` : '/catalogo');
  }

  function addToCart() {
    setSubmitted(true);
    const qty = Number(cantidad);
    const quantityInvalid = !Number.isInteger(qty) || qty < 1 || qty > stock;
    if (people?.currentUser && !isAdult(people.currentUser.fechaNacimiento) && detail?.restriccionEdad) {
      setNotice('Esta Compra Está Restringida Para Mayores De Edad');
      return;
    }
    if (!product || !detail || (detail.variantes && !chosen) || quantityInvalid || stock < 1) return;
    const payload = {
      producto: product.id,
      nombre: product.name,
      vendedor: detail.vendedor,
      talla: talla || null,
      color: color || null,
      cantidad: qty,
      precio: price,
    };
    console.log(payload);
    const palette = [];
    (detail.variantes || []).forEach((row) => {
      if (!row.color) return;
      if (talla && row.talla && row.talla !== talla) return;
      if (palette.some((item) => item.label === row.color)) return;
      palette.push({ label: row.color, price: row.price });
    });
    const added = cart.add({
      productId: product.id,
      name: product.name,
      unitPrice: offer?.price ?? price,
      quantity: qty,
      color: color || '',
      talla: talla || '',
      colors: palette,
      image: product.image,
      vendedor: detail.vendedor,
      stock,
      restriccionEdad: detail.restriccionEdad,
    });
    setNotice(added ? 'Agregado Al Carrito' : 'Solo Puedes Comprar A Un Vendedor Por Pedido');
    if (added) notify.success('Producto agregado al carrito');
    else notify.error('Solo puedes comprar a un vendedor por pedido');
  }

  function publishQuestion() {
    if (!pregunta.trim() || !product) return;
    const entry = { pregunta: pregunta.trim(), respuesta: '' };
    console.log({ producto: product.id, pregunta: entry.pregunta });
    api('/api/preguntas', {
      method: 'POST',
      body: JSON.stringify({ producto: product.id, pregunta: entry.pregunta }),
    }).catch(() => {});
    if (shop) shop.askQuestion({ producto: product.id, vendedor: detail?.vendedor, pregunta: entry.pregunta });
    setPreguntas((current) => [...current, entry]);
    setPregunta('');
    notify.success('Pregunta publicada con éxito');
  }

  function publishAnswer(item) {
    const text = respuesta.trim();
    if (!text || !product) return;
    console.log({ producto: product.id, pregunta: item.pregunta, respuesta: text });
    if (item.id && shop) shop.answerQuestion(item.id, text);
    setPreguntas((current) =>
      current.map((entry) => (entry.pregunta === item.pregunta ? { ...entry, respuesta: text } : entry)),
    );
    setRespuesta('');
    notify.success('Respuesta publicada con éxito');
  }

  function publishReview() {
    if (!comentario.trim() || !product) return;
    const entry = { autor: 'Cliente', estrellas: Number(estrellas), comentario: comentario.trim() };
    console.log({ producto: product.id, estrellas: entry.estrellas, comentario: entry.comentario });
    api('/api/resenas', {
      method: 'POST',
      body: JSON.stringify({ producto: product.id, estrellas: entry.estrellas, comentario: entry.comentario }),
    }).catch(() => {});
    setResenas((current) => [...current, entry]);
    setComentario('');
    notify.success('Reseña publicada con éxito');
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', fontFamily: '"Outfit", "Helvetica", "Arial", sans-serif' }}>
      <StoreHeader
        query={catalogQuery}
        onQueryChange={setCatalogQuery}
        onSearchSubmit={searchCatalog}
        onOpenCategories={() => setMenuOpen(true)}
      />
      {loadingRemote && !product ? (
        <Typography variant="h4" align="center" sx={{ my: 4 }}>
          Cargando
        </Typography>
      ) : !product || !detail ? (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h4" sx={{ mb: 2 }}>
            No Hay Resultados
          </Typography>
          <Button component={RouterLink} to="/catalogo" variant="contained" sx={buttonSx}>
            Volver Al Catálogo
          </Button>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(280px, 420px) 1fr' },
            gap: 3,
            p: { xs: 2, md: 4 },
            alignItems: 'start',
            maxWidth: 1100,
            mx: 'auto',
          }}
        >
          <Box
            component="img"
            src={product.image}
            alt={product.name}
            sx={{ width: '100%', height: { xs: 280, md: 420 }, objectFit: 'cover', borderRadius: 2, bgcolor: 'divider' }}
          />
          <Box>
            <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, md: 3 }, border: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h4" sx={{ fontFamily: 'inherit' }}>
                {product.name}
              </Typography>
              <Typography variant="h5" sx={{ my: 1 }}>
                {offer
                  ? `${formatPrice(offer.price)} `
                  : chosen || !detail.variantes
                    ? formatPrice(price)
                    : `Desde ${formatPrice(Math.min(...detail.variantes.map((row) => row.price)))}`}
                {offer ? (
                  <Typography component="span" sx={{ textDecoration: 'line-through', fontSize: '1rem' }}>
                    {formatPrice(offer.base)}
                  </Typography>
                ) : null}
              </Typography>
              <Typography sx={{ mb: 2 }}>{`Vendedor: ${detail.vendedor}`}</Typography>
              {tallas.length > 0 ? (
                <TextField
                  select
                  label="Talla"
                  value={talla}
                  onChange={(event) => {
                    setTalla(event.target.value);
                    setColor('');
                  }}
                  SelectProps={{ native: true }}
                  InputLabelProps={{ shrink: true }}
                  error={missingVariant && !talla}
                  helperText={missingVariant && !talla ? 'Elige una talla' : undefined}
                  sx={{ mr: 2, mb: 2, minWidth: 160, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                >
                  <option value="">Seleccione</option>
                  {tallas.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </TextField>
              ) : null}
              {colores.length > 0 || optionValues(detail.variantes || [], 'color').length > 0 ? (
                <TextField
                  select
                  label="Color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  SelectProps={{ native: true }}
                  InputLabelProps={{ shrink: true }}
                  error={missingVariant && !color}
                  helperText={missingVariant && !color ? 'Elige un color' : undefined}
                  sx={{ mb: 2, minWidth: 160, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                >
                  <option value="">Seleccione</option>
                  {(talla ? colores : optionValues(detail.variantes, 'color')).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </TextField>
              ) : null}
              <Typography sx={{ mb: 2 }}>
                {`${detail.servicio ? 'Cupos Disponibles' : 'Stock Disponible'}: ${stock}`}
              </Typography>
              {detail.servicio ? null : (
                <TextField
                  label="Cantidad"
                  type="number"
                  value={cantidad}
                  onChange={(event) => setCantidad(event.target.value)}
                  error={badQuantity}
                  helperText={badQuantity ? 'La cantidad supera el stock' : undefined}
                  inputProps={{ min: 1, 'aria-label': 'Cantidad' }}
                  sx={{ mb: 2, width: 140, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                />
              )}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
                <Button variant="contained" onClick={addToCart} disabled={stock < 1} sx={buttonSx}>
                  Agregar Al Carrito
                </Button>
                <Button
                  onClick={() => favorites.toggle(product)}
                  sx={{ ...buttonSx, color: 'text.primary' }}
                >
                  {favorites.has(product.id) ? 'Guardado' : 'Guardar'}
                </Button>
              </Box>
              <Button
                component={RouterLink}
                to={`/conversacion/${product.id}`}
                variant="contained"
                sx={{ ...buttonSx, mt: 2 }}
              >
                Chat Con El Vendedor
              </Button>
            </Box>
            <Tabs
              value={tab}
              onChange={(_, value) => setTab(value)}
              variant="scrollable"
              sx={{ mt: 2, '& .MuiTab-root': { textTransform: 'none', minHeight: 44, borderRadius: 999, mr: 1, bgcolor: 'primary.main', color: 'primary.contrastText', '&.Mui-selected': { color: 'primary.contrastText' } } }}
            >
              <Tab label="Descripción" />
              <Tab label={`Preguntas (${preguntas.length})`} />
              <Tab label={`Reseñas (${resenas.length})`} />
              <Tab label="Relacionados" />
            </Tabs>
            <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 2, mt: 1 }}>
              {tab === 0 ? <Typography>{detail.descripcion}</Typography> : null}
              {tab === 1 ? (
                <Box>
                  {(shop ? [...preguntas, ...shop.questions.filter((item) => item.producto === product.id && !preguntas.some((entry) => entry.pregunta === item.pregunta))] : preguntas).map((item, index) => (
                    <Box key={`${item.pregunta}-${index}`} sx={{ mb: 2 }}>
                      <Typography sx={{ fontWeight: 600 }}>{item.pregunta}</Typography>
                      <Typography>{item.respuesta || 'Sin Respuesta'}</Typography>
                      {!item.respuesta && canAnswerQuestions ? (
                        <Button onClick={() => publishAnswer(item)} sx={{ ...buttonSx, mt: 1 }}>
                          Publicar Respuesta
                        </Button>
                      ) : null}
                    </Box>
                  ))}
                  {canAnswerQuestions ? (
                    <TextField
                      value={respuesta}
                      onChange={(event) => setRespuesta(sanitizeCleanText(event.target.value, 200))}
                      placeholder="Respuesta Del Vendedor"
                      fullWidth
                      inputProps={{ 'aria-label': 'Respuesta Del Vendedor' }}
                      sx={{ mb: 1, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                    />
                  ) : null}
                  <TextField
                    value={pregunta}
                    onChange={(event) => setPregunta(sanitizeCleanText(event.target.value, 200))}
                    placeholder="Escribe Tu Pregunta"
                    fullWidth
                    inputProps={{ 'aria-label': 'Escribe Tu Pregunta' }}
                    sx={{ '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                  />
                  <Button variant="contained" onClick={publishQuestion} sx={{ ...buttonSx, mt: 1 }}>
                    Publicar Pregunta
                  </Button>
                </Box>
              ) : null}
              {tab === 2 ? (
                <Box>
                  {resenas.map((item, index) => (
                    <Box key={`${item.autor}-${index}`} sx={{ mb: 2 }}>
                      <Typography sx={{ fontWeight: 600 }}>{`${item.autor} · ${item.estrellas} estrellas`}</Typography>
                      <Typography>{item.comentario}</Typography>
                    </Box>
                  ))}
                  <TextField
                    select
                    label="Estrellas"
                    value={estrellas}
                    onChange={(event) => setEstrellas(event.target.value)}
                    SelectProps={{ native: true }}
                    sx={{ mb: 1, minWidth: 140, '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                  >
                    {['5', '4', '3', '2', '1'].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </TextField>
                  <TextField
                    value={comentario}
                    onChange={(event) => setComentario(sanitizeCleanText(event.target.value, 200))}
                    placeholder="Escribe Tu Reseña"
                    fullWidth
                    inputProps={{ 'aria-label': 'Escribe Tu Reseña' }}
                    sx={{ '& .MuiOutlinedInput-root': { minHeight: 48 } }}
                  />
                  <Button variant="contained" onClick={publishReview} sx={{ ...buttonSx, mt: 1 }}>
                    Publicar Reseña
                  </Button>
                </Box>
              ) : null}
              {tab === 3 ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  {related.map((item) => (
                    <ProductCard
                      key={item.id}
                      product={item}
                      favorite={favorites.has(item.id)}
                      onToggleFavorite={favorites.toggle}
                    />
                  ))}
                </Box>
              ) : null}
            </Box>
          </Box>
        </Box>
      )}
      <CategoryMenu open={menuOpen} selectedId={null} onClose={() => setMenuOpen(false)} onSelect={() => setMenuOpen(false)} />
      <Snackbar open={Boolean(notice)} autoHideDuration={2500} onClose={() => setNotice('')} message={notice} />
    </Box>
  );
}
