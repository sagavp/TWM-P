import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { CategoriesProvider } from '../../context/Categories/Categories';
import { PeopleProvider } from '../../context/People/People';
import { ShopProvider } from '../../context/Shop/Shop';
import theme from '../../theme/theme';
import AdminDashboard from './AdminDashboard';

globalThis.ResizeObserver =
  globalThis.ResizeObserver ||
  class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

function renderDashboard() {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        PeopleProvider,
        null,
        createElement(
          CategoriesProvider,
          null,
          createElement(ShopProvider, null, createElement(MemoryRouter, null, createElement(AdminDashboard))),
        ),
      ),
    ),
  );
}

test('muestra los indicadores de ventas, IVA, gráficos y tabla de últimas ventas', () => {
  renderDashboard();

  expect(screen.getByRole('heading', { name: 'Dashboard De Ventas Y Actividad' })).toBeTruthy();
  expect(screen.getByText('Ventas Totales')).toBeTruthy();
  expect(screen.getByText('IVA Recaudado (19%)')).toBeTruthy();
  expect(screen.getByText('Evolución De Ventas Por Mes')).toBeTruthy();
  expect(screen.getByText('Ventas Por Categoría')).toBeTruthy();
  expect(screen.getByText('Pedidos Por Estado')).toBeTruthy();
  expect(screen.getByText('Productos Más Vendidos')).toBeTruthy();
  expect(screen.getByText('Últimas Ventas Registradas')).toBeTruthy();

  fireEvent.change(screen.getByLabelText('Periodo'), { target: { value: '30d' } });
  expect(screen.getByLabelText('Periodo').value).toBe('30d');
});
