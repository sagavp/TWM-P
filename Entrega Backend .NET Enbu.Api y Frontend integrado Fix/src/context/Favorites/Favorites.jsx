import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../../services/api/api';
import { PeopleContext } from '../People/People';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children, initialIds = [] }) {
  const [ids, setIds] = useState(initialIds);
  const people = useContext(PeopleContext);

  const refresh = useCallback(async () => {
    if (import.meta.env.MODE === 'test') return;
    const token = localStorage.getItem('enbu_token');
    if (!token) {
      setIds([]);
      return;
    }
    try {
      const rows = await api('/api/favoritos');
      if (Array.isArray(rows)) {
        setIds(rows.map((item) => item.id).filter(Boolean));
      }
    } catch {
      // ignore load errors when unauthenticated
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, people?.currentUser?.rut]);

  function toggle(product) {
    const saved = !ids.includes(product.id);
    console.log({ favorito: product.id, nombre: product.name, guardado: saved });
    const req = saved
      ? api('/api/favoritos', { method: 'POST', body: JSON.stringify({ productoId: product.id, nombre: product.name }) })
      : api(`/api/favoritos/${encodeURIComponent(product.id)}`, { method: 'DELETE' });
    req.catch(() => {});
    setIds((current) =>
      current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id],
    );
  }

  return (
    <FavoritesContext.Provider value={{ ids, toggle, refresh, has: (id) => ids.includes(id) }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites requiere FavoritesProvider');
  return value;
}
