import { createContext, useContext, useState } from 'react';
import { api } from '../../services/api/api';

const CartContext = createContext(null);

export const sampleCartLine = {
  id: 'info-producto||Azul',
  productId: 'info-producto',
  name: 'Info Producto',
  unitPrice: 13990,
  quantity: 1,
  color: 'Azul',
  talla: '',
  image: '',
  vendedor: '',
  stock: '',
  colors: [
    { label: 'Azul', price: 13990 },
    { label: 'Rojo', price: 14990 },
    { label: 'Negro', price: 13990 },
  ],
};

function copyLine(line) {
  return { ...line, colors: (line.colors || []).map((color) => ({ ...color })) };
}

export function lineTotal(line) {
  return line.unitPrice * line.quantity;
}

export function CartProvider({ children, initialLines }) {
  const [lines, setLines] = useState(() =>
    initialLines === undefined ? [] : initialLines.map(copyLine),
  );

  function add(item) {
    const sellers = lines.map((line) => line.vendedor).filter(Boolean);
    if (item.vendedor && sellers.some((seller) => seller !== item.vendedor)) return false;
    const id = `${item.productId}|${item.talla || ''}|${item.color || ''}`;
    api('/api/carrito', { method: 'POST', body: JSON.stringify(item) }).catch(() => {});
    setLines((current) => {
      const existing = current.find((line) => line.id === id);
      if (!existing) {
        return [
          ...current,
          copyLine({
            ...item,
            id,
            talla: item.talla || '',
            color: item.color || '',
            colors: item.colors || [],
            vendedor: item.vendedor || '',
            stock: item.stock ?? '',
          }),
        ];
      }
      const cap = existing.stock === '' || existing.stock == null ? Infinity : Number(existing.stock);
      return current.map((line) =>
        line.id === id
          ? { ...line, quantity: Math.min(cap, line.quantity + item.quantity), unitPrice: item.unitPrice }
          : line,
      );
    });
    return true;
  }

  function setQuantity(id, quantity) {
    const line = lines.find((item) => item.id === id);
    const cap = !line || line.stock === '' || line.stock == null ? Infinity : Number(line.stock);
    const next = Math.min(cap, Math.max(1, Math.floor(Number(quantity) || 1)));
    api(`/api/carrito/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ quantity: next }) }).catch(() => {});
    setLines((current) => current.map((item) => (item.id === id ? { ...item, quantity: next } : item)));
  }

  function setColor(id, color) {
    setLines((current) => {
      const line = current.find((item) => item.id === id);
      if (!line) return current;
      const option = (line.colors || []).find((item) => item.label === color);
      const nextId = `${line.productId}|${line.talla || ''}|${color || ''}`;
      const updated = {
        ...line,
        id: nextId,
        color,
        unitPrice: option ? option.price : line.unitPrice,
      };
      const others = current.filter((item) => item.id !== id && item.id !== nextId);
      const duplicate = current.find((item) => item.id === nextId && item.id !== id);
      if (duplicate) {
        return [...others, { ...updated, quantity: updated.quantity + duplicate.quantity }];
      }
      return current.map((item) => (item.id === id ? updated : item));
    });
  }

  function remove(id) {
    api(`/api/carrito/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setLines((current) => current.filter((line) => line.id !== id));
  }

  function clear() {
    api('/api/carrito', { method: 'DELETE' }).catch(() => {});
    setLines([]);
  }

  return (
    <CartContext.Provider value={{ lines, add, setQuantity, setColor, remove, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart requiere CartProvider');
  return value;
}
