import { createContext, useContext, useState } from 'react';
import { api } from '../../services/api/api';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children, initialIds = [] }) {
  const [ids, setIds] = useState(initialIds);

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
    <FavoritesContext.Provider value={{ ids, toggle, has: (id) => ids.includes(id) }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites requiere FavoritesProvider');
  return value;
}
