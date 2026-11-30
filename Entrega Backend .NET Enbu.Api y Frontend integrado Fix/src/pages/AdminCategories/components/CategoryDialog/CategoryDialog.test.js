import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import CategoryDialog from './CategoryDialog';

afterEach(() => {
  vi.restoreAllMocks();
});

const tree = [
  { id: 'servicios', label: 'Servicios', children: [] },
  { id: 'productos', label: 'Productos', children: [] },
];

test('valida y guarda una nueva categoría bajo la categoría padre seleccionada', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const onSave = vi.fn();
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(CategoryDialog, {
        open: true,
        tree,
        category: null,
        defaultParentId: 'productos',
        onClose: () => {},
        onSave,
      }),
    ),
  );

  fireEvent.change(screen.getByLabelText('Nombre De La Categoría'), { target: { value: 'Mascotas' } });
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Alimentos y accesorios' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Categoría' }));

  expect(onSave).toHaveBeenCalledWith(
    {
      id: null,
      label: 'Mascotas',
      descripcion: 'Alimentos y accesorios',
      parentId: 'productos',
      activa: true,
    },
    false,
  );
  expect(log).toHaveBeenCalled();
});
