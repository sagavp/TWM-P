import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import CartSummary from './CartSummary';

test('muestra el total y envía el pago', () => {
  const onPay = vi.fn();
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(CartSummary, { total: 13990, error: '', onPay }),
    ),
  );

  expect(screen.getByRole('heading', { name: 'Resumen De Tu Compra' })).toBeTruthy();
  expect(screen.getByText('Subtotal (Sin IVA):')).toBeTruthy();
  expect(screen.getByText('IVA (19%):')).toBeTruthy();
  expect(screen.getByText('$13.990')).toBeTruthy();
  expect(screen.getByText('El Pago Es 100% Seguro')).toBeTruthy();
  expect(screen.getByText(/Calcularemos El Envío En El/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Proceder Con El Pago' }));
  expect(onPay).toHaveBeenCalled();
});
