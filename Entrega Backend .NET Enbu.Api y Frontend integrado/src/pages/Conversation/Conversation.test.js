import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../theme/theme';
import Conversation from './Conversation';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderConversation(path) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/conversacion/:id', element: createElement(Conversation) }),
          createElement(Route, { path: '/conversacion', element: createElement(Conversation) }),
          createElement(Route, { path: '/producto/:id', element: createElement('p', null, 'Ficha') }),
          createElement(Route, { path: '/catalogo', element: createElement('p', null, 'Catálogo') }),
        ),
      ),
    ),
  );
}

test('envía un mensaje al vendedor del producto y permite cerrar', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderConversation('/conversacion/cafe');

  expect(screen.getByText('Vendedor')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));
  expect(screen.getByText('Escribe Un Mensaje')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola, Quiero El Café' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));
  expect(screen.getByText('Hola, Quiero El Café')).toBeTruthy();
  expect(log).toHaveBeenCalledWith({
    tipo: 'mensaje',
    producto: 'cafe',
    vendedor: 'Granos Del Sur',
    mensaje: 'Hola, Quiero El Café',
    archivo: null,
  });

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Conversación' }));
  expect(screen.getByText('Ficha')).toBeTruthy();
});

test('termina la conversación y no vuelve a enviar', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderConversation('/conversacion');

  fireEvent.click(screen.getByRole('button', { name: 'Terminar Conversación' }));
  expect(screen.getByText('Conversación Terminada')).toBeTruthy();
  expect(log).toHaveBeenCalledWith({
    tipo: 'conversacion',
    accion: 'terminar',
    producto: null,
    vendedor: 'Vendedor',
    mensajes: 0,
  });

  fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Otro Mensaje' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));
  expect(log).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Otro Mensaje')).toBeNull();
});
