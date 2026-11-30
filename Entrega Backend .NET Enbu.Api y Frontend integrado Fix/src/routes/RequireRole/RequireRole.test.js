import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test } from 'vitest';
import { PeopleProvider } from '../../context/People/People';
import RequireRole from './RequireRole';

function renderAt(people) {
  return render(
    createElement(
      PeopleProvider,
      { initialPeople: people },
      createElement(
        MemoryRouter,
        { initialEntries: ['/admin'] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/', element: createElement('p', null, 'Login') }),
          createElement(Route, {
            path: '/admin',
            element: createElement(RequireRole, { role: 'administrador' }, createElement('p', null, 'Panel')),
          }),
        ),
      ),
    ),
  );
}

test('redirige al login si la sesión no es de administrador', () => {
  renderAt([{ rut: '11.111.111-1', roles: ['cliente'], telefonos: [] }]);
  expect(screen.getByText('Login')).toBeTruthy();
  expect(screen.queryByText('Panel')).toBeNull();
});
