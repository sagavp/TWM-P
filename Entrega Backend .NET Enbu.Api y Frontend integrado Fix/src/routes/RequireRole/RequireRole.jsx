import { Navigate } from 'react-router-dom';
import { useContext } from 'react';
import { PeopleContext } from '../../context/People/People';

// Protege una ruta: solo deja pasar a quien inició sesión con uno de los roles permitidos.
export default function RequireRole({ role, roles, children }) {
  const people = useContext(PeopleContext);
  const allowedList = Array.isArray(roles) ? roles : role ? [role] : [];
  const allowed =
    people?.currentUser &&
    allowedList.includes(people.currentRole) &&
    allowedList.some((r) => people.currentUser.roles.includes(r));
  if (!allowed) return <Navigate to="/" replace />;
  return children;
}
