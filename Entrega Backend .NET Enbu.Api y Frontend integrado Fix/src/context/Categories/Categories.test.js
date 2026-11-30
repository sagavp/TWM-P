import { createElement } from 'react';
import { act, render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { CategoriesProvider, useCategories } from './Categories';

const initialTree = [
  { id: 'servicios', label: 'Servicios', children: [{ id: 'aseo', label: 'Aseo' }] },
  { id: 'productos', label: 'Productos', children: [] },
];

function setup() {
  const ref = {};
  function Probe() {
    Object.assign(ref, useCategories());
    return null;
  }
  render(createElement(CategoriesProvider, { initialTree }, createElement(Probe)));
  return ref;
}

test('crea, edita y elimina categorías', () => {
  const ctx = setup();
  let result;
  act(() => {
    result = ctx.addCategory({ label: 'Juguetes', parentId: 'productos' });
  });
  expect(result.node.id).toBe('juguetes');
  expect(ctx.tree[1].children[0].label).toBe('Juguetes');

  act(() => {
    result = ctx.updateCategory('juguetes', { label: 'Juguetes Y Niños', parentId: 'productos', activa: false });
  });
  expect(ctx.tree[1].children[0].label).toBe('Juguetes Y Niños');
  expect(ctx.visibleTree[1].children).toHaveLength(0);

  act(() => {
    result = ctx.removeCategory('juguetes');
  });
  expect(ctx.tree[1].children).toHaveLength(0);
});

test('valida duplicados, raíces y subcategorías', () => {
  const ctx = setup();
  expect(ctx.addCategory({ label: 'aseo', parentId: 'servicios' }).error).toBe(
    'Ya existe una categoría con ese nombre en ese nivel',
  );
  expect(ctx.removeCategory('servicios').error).toBe('Las categorías principales no se pueden eliminar');
  expect(ctx.updateCategory('servicios', { label: 'Servicios', parentId: 'aseo' }).error).toBe(
    'Las categorías principales no pueden moverse',
  );
});
