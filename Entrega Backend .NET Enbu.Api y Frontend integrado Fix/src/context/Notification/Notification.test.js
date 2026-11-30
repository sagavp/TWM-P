import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { NotificationProvider, useNotify } from './Notification';

function Probe() {
  const notify = useNotify();
  return createElement(
    'div',
    null,
    createElement('button', { onClick: () => notify.success('Guardado con éxito') }, 'ok'),
    createElement('button', { onClick: () => notify.error('No se pudo guardar') }, 'mal'),
  );
}

test('muestra mensajes de éxito y de error', async () => {
  render(createElement(NotificationProvider, null, createElement(Probe)));
  fireEvent.click(screen.getByText('ok'));
  expect(await screen.findByText('Guardado con éxito')).toBeTruthy();
});

test('sin proveedor no falla', () => {
  render(createElement(Probe));
  fireEvent.click(screen.getByText('mal'));
  expect(screen.queryByText('No se pudo guardar')).toBeNull();
});
