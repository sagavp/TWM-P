import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import StarRating from './StarRating';

test('marca las estrellas hasta la calificación elegida', () => {
  const onChange = vi.fn();
  render(createElement(ThemeProvider, { theme }, createElement(StarRating, { value: 3, onChange })));

  expect(screen.getByRole('button', { name: '3 Estrellas' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: '4 Estrellas' }).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: '5 Estrellas' }));
  expect(onChange).toHaveBeenCalledWith(5);
});
