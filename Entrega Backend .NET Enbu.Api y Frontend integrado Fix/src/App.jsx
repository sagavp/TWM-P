import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import LoginPage from './pages/LoginPage';
import Register from './pages/Register/Register';
import CompanyRegister from './pages/CompanyRegister/CompanyRegister';
import Profile from './pages/Profile/Profile';
import CompanyProfile from './pages/CompanyProfile/CompanyProfile';
import Catalog from './pages/Catalog/Catalog';
import Management from './pages/Management/Management';
import Quotes from './pages/Quotes/Quotes';
import Sales from './pages/Sales/Sales';
import Purchases from './pages/Purchases/Purchases';
import Favorites from './pages/Favorites/Favorites';
import Product from './pages/Product/Product';
import Help from './pages/Help/Help';
import Cart from './pages/Cart/Cart';
import Conversation from './pages/Conversation/Conversation';
import Checkout from './pages/Checkout/Checkout';
import PurchaseDone from './pages/PurchaseDone/PurchaseDone';
import Review from './pages/Review/Review';
import Inbox from './pages/Inbox/Inbox';
import AdminDashboard from './pages/AdminDashboard/AdminDashboard';
import AdminUsers from './pages/AdminUsers/AdminUsers';
import AdminCategories from './pages/AdminCategories/AdminCategories';
import RequireRole from './routes/RequireRole/RequireRole';
import theme from './theme/theme';
import { CartProvider } from './context/Cart/Cart';
import { FavoritesProvider } from './context/Favorites/Favorites';
import { PeopleProvider } from './context/People/People';
import { ShopProvider } from './context/Shop/Shop';
import { NotificationProvider } from './context/Notification/Notification';
import { CategoriesProvider } from './context/Categories/Categories';

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <NotificationProvider>
      <BrowserRouter>
        <PeopleProvider>
        <CategoriesProvider>
        <ShopProvider>
        <FavoritesProvider>
          <CartProvider>
            <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/registro-empresa" element={<CompanyRegister />} />
          <Route path="/perfil" element={<Profile />} />
          <Route path="/perfil-empresa" element={<RequireRole roles={['emprendedor', 'administrador']}><CompanyProfile /></RequireRole>} />
          <Route path="/catalogo" element={<Catalog />} />
          <Route path="/gestion" element={<RequireRole roles={['emprendedor', 'administrador']}><Management /></RequireRole>} />
          <Route path="/cotizaciones" element={<Quotes />} />
          <Route path="/mis-ventas" element={<RequireRole roles={['emprendedor', 'administrador']}><Sales /></RequireRole>} />
          <Route path="/mis-compras" element={<Purchases />} />
          <Route path="/favoritos" element={<Favorites />} />
          <Route path="/carro" element={<Cart />} />
          <Route path="/pago" element={<Checkout />} />
          <Route path="/compra-terminada" element={<PurchaseDone />} />
          <Route path="/calificar/:numero" element={<Review />} />
          <Route path="/mensajes" element={<Inbox />} />
          <Route path="/conversacion" element={<Conversation />} />
          <Route path="/conversacion/:id" element={<Conversation />} />
          <Route path="/producto/:id" element={<Product />} />
          <Route path="/centro-de-ayuda" element={<Help />} />
          <Route path="/admin" element={<RequireRole role="administrador"><AdminDashboard /></RequireRole>} />
          <Route path="/admin/usuarios" element={<RequireRole role="administrador"><AdminUsers /></RequireRole>} />
          <Route path="/admin/categorias" element={<RequireRole role="administrador"><AdminCategories /></RequireRole>} />
          <Route path="*" element={<Navigate to="/catalogo" replace />} />
            </Routes>
          </CartProvider>
        </FavoritesProvider>
        </ShopProvider>
        </CategoriesProvider>
        </PeopleProvider>
      </BrowserRouter>
      </NotificationProvider>
    </ThemeProvider>
  );
}
