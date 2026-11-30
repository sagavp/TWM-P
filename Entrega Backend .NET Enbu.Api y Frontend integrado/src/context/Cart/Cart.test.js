import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { CartProvider, sampleCartLine, useCart } from './Cart';

function Harness() {
  const cart = useCart();
  const first = cart.lines[0];
  return createElement(
    'div',
    null,
    createElement(
      'p',
      null,
      cart.lines.map((line) => `${line.name}:${line.quantity}:${line.color}:${line.unitPrice}`).join('|') || 'vacio',
    ),
    createElement(
      'button',
      { onClick: () => first && cart.setQuantity(first.id, first.quantity + 1) },
      'mas',
    ),
    createElement('button', { onClick: () => first && cart.setColor(first.id, 'Rojo') }, 'rojo'),
    createElement('button', { onClick: () => first && cart.remove(first.id) }, 'borrar'),
    createElement(
      'button',
      {
        onClick: () =>
          cart.add({
            productId: 'cafe',
            name: 'Café En Grano 1 Kg',
            unitPrice: 12990,
            quantity: 2,
            color: '',
            talla: '',
            colors: [],
            image: '',
          }),
      },
      'agregar',
    ),
    createElement(
      'button',
      {
        onClick: () => {
          const added = cart.add({
            productId: 'notebook',
            name: 'Notebook 14 Pulgadas',
            unitPrice: 549990,
            quantity: 1,
            color: '',
            talla: '',
            colors: [],
            image: '',
            vendedor: 'Taller Andino',
          });
          if (!added) document.body.dataset.rejected = 'si';
        },
      },
      'otro',
    ),
  );
}

function renderCart(initialLines = [sampleCartLine]) {
  return render(createElement(CartProvider, { initialLines }, createElement(Harness)));
}

test('inicia vacío por defecto cuando no se pasa initialLines', () => {
  render(createElement(CartProvider, null, createElement(Harness)));
  expect(screen.getByText('vacio')).toBeTruthy();
});

test('parte con el producto del frame y actualiza cantidad, color y borrado', () => {
  renderCart();

  expect(screen.getByText('Info Producto:1:Azul:13990')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'mas' }));
  expect(screen.getByText('Info Producto:2:Azul:13990')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'rojo' }));
  expect(screen.getByText('Info Producto:2:Rojo:14990')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'borrar' }));
  expect(screen.getByText('vacio')).toBeTruthy();
});

test('no mezcla vendedores en la misma compra', () => {
  renderCart([
    {
      id: 'cafe||',
      productId: 'cafe',
      name: 'Café En Grano 1 Kg',
      unitPrice: 12990,
      quantity: 1,
      color: '',
      talla: '',
      image: '',
      vendedor: 'Granos Del Sur',
      stock: 20,
      colors: [],
    },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'otro' }));
  expect(document.body.dataset.rejected).toBe('si');
  expect(screen.getByText('Café En Grano 1 Kg:1::12990')).toBeTruthy();
});

test('suma la cantidad cuando el mismo producto vuelve a entrar', () => {
  renderCart([]);

  fireEvent.click(screen.getByRole('button', { name: 'agregar' }));
  fireEvent.click(screen.getByRole('button', { name: 'agregar' }));
  expect(screen.getByText('Café En Grano 1 Kg:4::12990')).toBeTruthy();
});
