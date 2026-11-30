import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test, vi } from 'vitest';
import { sampleCartLine } from '../../../../context/Cart/Cart';
import theme from '../../../../theme/theme';
import CartLine from './CartLine';

test('cambia la cantidad, el color y permite quitar la línea', () => {
  const onQuantity = vi.fn();
  const onColor = vi.fn();
  const onRemove = vi.fn();
  const onToggleFavorite = vi.fn();

  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(CartLine, {
        line: sampleCartLine,
        favorite: false,
        onQuantity,
        onColor,
        onRemove,
        onToggleFavorite,
      }),
    ),
  );

  expect(screen.getByText('Info Producto')).toBeTruthy();
  expect(screen.getByText('$13.990')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar Cantidad De Info Producto' }));
  expect(onQuantity).toHaveBeenCalledWith(sampleCartLine.id, 2);
  fireEvent.change(screen.getByLabelText('Color De Info Producto'), { target: { value: 'Rojo' } });
  expect(onColor).toHaveBeenCalledWith(sampleCartLine.id, 'Rojo');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Info Producto Del Carro' }));
  expect(onRemove).toHaveBeenCalledWith(sampleCartLine.id);
  fireEvent.click(screen.getByRole('button', { name: 'Agregar Info Producto A Favoritos' }));
  expect(onToggleFavorite).toHaveBeenCalledWith(sampleCartLine);
});
