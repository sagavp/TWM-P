import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import ChatPanel from './ChatPanel';

function renderPanel(extra = {}) {
  const props = {
    messages: [],
    draft: '',
    attachment: '',
    ended: false,
    error: '',
    emojiOpen: false,
    onDraftChange: vi.fn(),
    onSend: vi.fn(),
    onClose: vi.fn(),
    onEnd: vi.fn(),
    onAttach: vi.fn(),
    onToggleEmoji: vi.fn(),
    onPickEmoji: vi.fn(),
    ...extra,
  };
  render(createElement(ThemeProvider, { theme }, createElement(ChatPanel, props)));
  return props;
}

test('muestra el panel del vendedor y avisa las acciones', () => {
  const props = renderPanel();

  expect(screen.getByText('Vendedor')).toBeTruthy();
  expect(screen.getByPlaceholderText('Texto.....')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Terminar Conversación' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Conversación' }));
  fireEvent.click(screen.getByRole('button', { name: 'Terminar Conversación' }));
  fireEvent.click(screen.getByRole('button', { name: 'Insertar Emoji' }));

  expect(props.onSend).toHaveBeenCalled();
  expect(props.onClose).toHaveBeenCalled();
  expect(props.onEnd).toHaveBeenCalled();
  expect(props.onToggleEmoji).toHaveBeenCalled();
});

test('inserta un emoji y toma el nombre del archivo', () => {
  const props = renderPanel({ emojiOpen: true });

  fireEvent.click(screen.getByRole('button', { name: 'Emoji 👍' }));
  expect(props.onPickEmoji).toHaveBeenCalledWith('👍');

  const input = document.querySelector('input[type="file"]');
  fireEvent.change(input, { target: { files: [new File(['hola'], 'nota.txt', { type: 'text/plain' })] } });
  expect(props.onAttach).toHaveBeenCalledWith('nota.txt');
});
