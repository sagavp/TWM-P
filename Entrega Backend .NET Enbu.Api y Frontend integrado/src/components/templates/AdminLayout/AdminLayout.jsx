import { useContext } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Category from '@mui/icons-material/Category';
import Dashboard from '@mui/icons-material/Dashboard';
import Logout from '@mui/icons-material/Logout';
import People from '@mui/icons-material/People';
import Storefront from '@mui/icons-material/Storefront';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import logo from '../../../assets/logo.png';
import { PeopleContext } from '../../../context/People/People';

const navLinks = [
  { label: 'Dashboard', to: '/admin', icon: Dashboard },
  { label: 'Usuarios', to: '/admin/usuarios', icon: People },
  { label: 'Categorías', to: '/admin/categorias', icon: Category },
  { label: 'Ir A La Tienda', to: '/catalogo', icon: Storefront },
];

export default function AdminLayout({ title, actions, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const people = useContext(PeopleContext);
  const adminName = people?.currentUser ? `${people.currentUser.nombre || 'Admin'} ${people.currentUser.apellido || ''}`.trim() : 'Administrador';

  function handleLogout() {
    people?.logout?.();
    navigate('/');
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', flexDirection: 'column' }}>
      <Box
        component="header"
        sx={{
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 2, md: 4 },
          py: 1.5,
          gap: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box component={RouterLink} to="/admin" sx={{ display: 'flex' }}>
            <Box
              component="img"
              src={logo}
              alt="Enbu"
              sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'background.paper' }}
            />
          </Box>
          <Typography variant="h5" sx={{ color: 'inherit', fontWeight: 700 }}>
            Panel De Administración
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: 'background.paper', color: 'primary.main', width: 40, height: 40, fontWeight: 700 }}>
              {adminName[0] || 'A'}
            </Avatar>
            <Typography sx={{ fontWeight: 600 }}>{adminName}</Typography>
          </Box>
          <Button
            variant="outlined"
            startIcon={<Logout />}
            onClick={handleLogout}
            sx={{ color: 'primary.contrastText', borderColor: 'primary.contrastText', minHeight: 40 }}
          >
            Cerrar Sesión
          </Button>
        </Box>
      </Box>

      <Box
        sx={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '250px 1fr' },
          gap: 3,
          p: { xs: 2, md: 4 },
          alignItems: 'start',
        }}
      >
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, boxShadow: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, px: 2, py: 1 }}>
            Administración
          </Typography>
          <List disablePadding>
            {navLinks.map((item) => {
              const Icon = item.icon;
              const selected = location.pathname === item.to;
              return (
                <ListItemButton
                  key={item.to}
                  component={RouterLink}
                  to={item.to}
                  selected={selected}
                  sx={{ borderRadius: 2, mb: 0.5 }}
                >
                  <ListItemIcon sx={{ minWidth: 38 }}>
                    <Icon color={selected ? 'primary' : 'inherit'} />
                  </ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              );
            })}
          </List>
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
              mb: 3,
            }}
          >
            <Typography variant="h4">{title}</Typography>
            {actions ? <Box sx={{ display: 'flex', gap: 1 }}>{actions}</Box> : null}
          </Box>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
