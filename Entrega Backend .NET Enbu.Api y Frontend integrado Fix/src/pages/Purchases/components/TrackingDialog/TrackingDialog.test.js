import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import { purchases } from '../../data/purchases';
import TrackingDialog from './TrackingDialog';

const shipment = purchases.find((order) => order.numero === '2104').seguimiento;

test('muestra el envío y revela el evento siguiente', () => {
  const onClose = vi.fn();
  render(createElement(ThemeProvider, { theme }, createElement(TrackingDialog, { shipment, onClose })));

  expect(screen.getByText('Seguimiento De Envío 80030')).toBeTruthy();
  expect(screen.getByText('Courier Asignado: Starken')).toBeTruthy();
  expect(screen.getByText('Entrega Estimada: 7 De Septiembre')).toBeTruthy();
  expect(screen.getByText('Destino: Chillán')).toBeTruthy();
  expect(screen.getByText('Pago Confirmado, 3 De Septiembre 15:46')).toBeTruthy();
  expect(screen.queryByText('Entregado En Destino, 7 De Septiembre 18:05')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Ver Más Del Envío' }));
  expect(screen.getByText('Entregado En Destino, 7 De Septiembre 18:05')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ver Más Del Envío' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Seguimiento' }));
  expect(onClose).toHaveBeenCalled();
});
