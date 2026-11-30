import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PeopleProvider, contactConflict, isAdult, usePeople } from './People';

const people = [
  { rut: '1-9', correo: 'ana@correo.cl', telefonos: ['911111111'], roles: ['cliente'] },
];

test('rechaza un correo o teléfono repetido y reconoce la mayoría de edad', () => {
  expect(contactConflict(people, { correo: 'ana@correo.cl', telefonos: [], rut: '2-7' })).toBe(
    'Ese correo ya está registrado',
  );
  expect(contactConflict(people, { correo: 'otro@correo.cl', telefonos: ['911111111'], rut: '2-7' })).toBe(
    'Ese teléfono ya está registrado',
  );
  expect(contactConflict(people, { correo: 'ana@correo.cl', telefonos: ['911111111'], rut: '1-9' })).toBe('');
  expect(isAdult('2015-01-01', new Date('2026-10-18'))).toBe(false);
  expect(isAdult('1990-01-15', new Date('2026-10-18'))).toBe(true);
});

function Probe() {
  const { registerPerson, people: list } = usePeople();
  return createElement(
    'button',
    {
      onClick: () =>
        registerPerson({
          rut: '1-9',
          correo: 'ana@correo.cl',
          telefonos: ['911111111'],
          roles: ['emprendedor'],
        }),
    },
    list.find((item) => item.rut === '1-9').roles.join(','),
  );
}

test('la misma persona puede ser cliente y emprendedor', () => {
  render(createElement(PeopleProvider, { initialPeople: people }, createElement(Probe)));
  expect(screen.getByRole('button').textContent).toBe('cliente');
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('cliente,emprendedor');
});
