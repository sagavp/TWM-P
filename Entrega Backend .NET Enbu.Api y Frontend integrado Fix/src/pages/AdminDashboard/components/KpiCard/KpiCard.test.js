import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import KpiCard from './KpiCard';

test('muestra la etiqueta, el valor y el subtítulo del indicador', () => {
  render(createElement(KpiCard, { label: 'Ventas Totales', value: '$ 589.980', subtitle: 'IVA incluido' }));
  expect(screen.getByText('Ventas Totales')).toBeTruthy();
  expect(screen.getByText('$ 589.980')).toBeTruthy();
  expect(screen.getByText('IVA incluido')).toBeTruthy();
});
