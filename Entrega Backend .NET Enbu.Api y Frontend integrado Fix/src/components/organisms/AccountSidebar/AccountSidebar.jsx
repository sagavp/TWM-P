import { useContext } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { PeopleContext } from '../../../context/People/People';

const sections = [
  { id: 'favoritos', label: 'Favoritos', to: '/favoritos', chevron: true },
  { id: 'ventas', label: 'Mis Ventas', to: '/mis-ventas', chevron: true },
  { id: 'compras', label: 'Mis Compras', to: '/mis-compras', chevron: true },
  { id: 'direcciones', label: 'Direcciones' },
  { id: 'ayuda', label: 'Centro De Ayuda', to: '/centro-de-ayuda' },
];

const itemSx = {
  display: 'flex',
  alignItems: 'center',
  py: 0.75,
  fontSize: '1.15rem',
  color: 'inherit',
  textDecoration: 'none',
};

export default function AccountSidebar({ current }) {
  const people = useContext(PeopleContext);
  const displayName = people?.currentUser?.nombre || 'Cliente';
  const showSeller = !people?.currentUser || people.currentRole === 'emprendedor' || people.currentRole === 'administrador';
  const visibleSections = sections.filter((section) => section.id !== 'ventas' || showSeller);

  return (
    <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 3, p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2, color: 'inherit', fontFamily: 'inherit' }}>
        Mi Cuenta
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Avatar sx={{ bgcolor: 'background.paper', color: 'primary.main', fontWeight: 700 }}>
          {displayName[0] || 'C'}
        </Avatar>
        <Typography sx={{ fontWeight: 600 }}>{`Hola, ${displayName}`}</Typography>
      </Box>
      <Link component={RouterLink} to="/perfil" underline="none" color="inherit" sx={{ ...itemSx, fontWeight: 600 }}>
        Mi Perfil
      </Link>
      <Link component={RouterLink} to="/perfil" underline="none" color="inherit" sx={{ ...itemSx, fontWeight: 600 }}>
        Datos Personales
      </Link>
      {visibleSections.map((section) => {
        const active = section.id === current;
        const content = (
          <>
            {section.label}
            {section.chevron ? <ChevronRight /> : null}
          </>
        );
        if (!section.to) {
          return (
            <Typography key={section.id} sx={{ ...itemSx, fontWeight: 600 }}>
              {content}
            </Typography>
          );
        }
        return (
          <Link
            key={section.id}
            component={RouterLink}
            to={section.to}
            underline="none"
            aria-current={active ? 'page' : undefined}
            sx={{ ...itemSx, fontWeight: active ? 700 : 600 }}
          >
            {content}
          </Link>
        );
      })}
    </Box>
  );
}
