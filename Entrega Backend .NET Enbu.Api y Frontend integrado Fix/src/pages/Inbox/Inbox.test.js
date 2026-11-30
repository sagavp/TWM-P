import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { ShopProvider } from '../../context/Shop/Shop';
import theme from '../../theme/theme';
import Inbox from './Inbox';

test('muestra el historial vacío', () => {
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(MemoryRouter, null, createElement(ShopProvider, null, createElement(Inbox))),
    ),
  );
  expect(screen.getByRole('heading', { name: 'Mensajes' })).toBeTruthy();
  expect(screen.getByText('No Hay Conversaciones')).toBeTruthy();
});
