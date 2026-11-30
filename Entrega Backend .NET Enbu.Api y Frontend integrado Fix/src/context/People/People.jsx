import { createContext, useContext, useState } from 'react';
import { checkPassword, hashPassword } from '../../utils/password/password';
import { sameRut } from '../../utils/rut/rut';

export const PeopleContext = createContext(null);

export const ROLES = ['cliente', 'emprendedor', 'administrador'];

export function isAdult(value, today = new Date()) {
  if (!value) return false;
  const birth = new Date(`${value}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return false;
  const current = new Date(today);
  current.setHours(0, 0, 0, 0);
  if (birth > current) return false;
  let age = current.getFullYear() - birth.getFullYear();
  const month = current.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && current.getDate() < birth.getDate())) age -= 1;
  return age >= 18;
}

export function contactConflict(people, { correo = '', telefonos = [], rut = '' }) {
  const email = String(correo || '').trim().toLowerCase();
  const phones = telefonos.map((item) => String(item).trim()).filter(Boolean);
  for (const person of people) {
    if (rut && (person.rut === rut || sameRut(person.rut, rut))) continue;
    if (email && String(person.correo || '').toLowerCase() === email) return 'Ese correo ya está registrado';
    if ((person.telefonos || []).some((item) => phones.includes(item))) return 'Ese teléfono ya está registrado';
  }
  return '';
}

// Contraseñas de demostración (solo se guarda su hash bcrypt):
// 11.111.111-1 -> Enbu1234 | 22.222.222-2 -> Admin1234 | 15.234.567-4 -> Vende1234
const seed = [
  {
    rut: '11.111.111-1',
    nombre: 'Cliente',
    apellido: 'Enbu',
    correo: 'cliente@enbu.cl',
    telefonos: ['911111111'],
    fechaNacimiento: '1990-01-15',
    roles: ['cliente', 'emprendedor'],
    activo: true,
    fechaRegistro: '2026-08-02',
    passwordHash: '$2a$10$Ve.7mHSbk9siduj/2XYP1eImyZhXfd5Mbl.EuMV9rCtQRRV.zakNy',
    direcciones: [
      { id: 'dir-1', calle: 'Avenida Principal', numero: '123', comuna: 'Santiago', region: 'Metropolitana' },
    ],
  },
  {
    rut: '22.222.222-2',
    nombre: 'Admin',
    apellido: 'Enbu',
    correo: 'admin@enbu.cl',
    telefonos: ['922222222'],
    fechaNacimiento: '1985-03-10',
    roles: ['administrador'],
    activo: true,
    fechaRegistro: '2026-07-15',
    passwordHash: '$2a$10$RMszFmk.CNkatlc3RSDiyuQF5BvlP1SHUJBd7kfWDWr6WACKKnWuy',
    direcciones: [
      { id: 'dir-2', calle: 'Alameda', numero: '1500', comuna: 'Santiago', region: 'Metropolitana' },
    ],
  },
  {
    rut: '15.234.567-4',
    nombre: 'Camila',
    apellido: 'Soto',
    correo: 'camila@enbu.cl',
    telefonos: ['933333333'],
    fechaNacimiento: '1994-07-21',
    roles: ['cliente', 'emprendedor'],
    activo: true,
    fechaRegistro: '2026-09-10',
    passwordHash: '$2a$10$1ZSd7.93z9j36HvhtZWTj.fmsOeWXDvkp8P96VfwMJrLaZ6qSWKcW',
    direcciones: [
      { id: 'dir-3', calle: 'Los Aromos', numero: '45', comuna: 'Providencia', region: 'Metropolitana' },
    ],
  },
  {
    rut: '17.654.321-3',
    nombre: 'Andrés',
    apellido: 'Muñoz',
    correo: 'andres@enbu.cl',
    telefonos: ['944444444'],
    fechaNacimiento: '2001-11-02',
    roles: ['cliente'],
    activo: true,
    fechaRegistro: '2026-10-05',
    passwordHash: '$2a$10$1ZSd7.93z9j36HvhtZWTj.fmsOeWXDvkp8P96VfwMJrLaZ6qSWKcW',
    direcciones: [
      { id: 'dir-4', calle: 'Freire', numero: '880', comuna: 'Concepción', region: 'Biobío' },
    ],
  },
];

function loadSavedSession() {
  if (import.meta.env.MODE === 'test') return null;
  try {
    const raw = sessionStorage.getItem('enbu_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(rut, role) {
  if (import.meta.env.MODE === 'test') return;
  try {
    sessionStorage.setItem('enbu_session', JSON.stringify({ rut, role }));
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function PeopleProvider({ children, initialPeople = seed }) {
  const [people, setPeople] = useState(initialPeople);
  const [currentRut, setCurrentRut] = useState(() => loadSavedSession()?.rut ?? initialPeople[0]?.rut ?? '');
  const [currentRole, setCurrentRole] = useState(() => loadSavedSession()?.role ?? 'cliente');
  const currentUser = people.find((person) => person.rut === currentRut) ?? null;

  function findPerson(rut) {
    return people.find((item) => item.rut === rut || sameRut(item.rut, rut)) ?? null;
  }

  function registerPerson(person) {
    const conflict = contactConflict(people, person);
    if (conflict) return conflict;
    const existing = findPerson(person.rut);
    if (existing) {
      const roles = [...new Set([...existing.roles, ...(person.roles || [])])];
      setPeople((current) =>
        current.map((item) => (item.rut === existing.rut ? { ...item, ...person, rut: existing.rut, roles } : item)),
      );
      return '';
    }
    setPeople((current) => [...current, { activo: true, fechaRegistro: new Date().toISOString().slice(0, 10), ...person }]);
    return '';
  }

  // Alta hecha por el administrador: el RUT no puede repetirse.
  function createPerson(person) {
    if (findPerson(person.rut)) return 'Ese RUT ya está registrado';
    return registerPerson(person);
  }

  function updatePerson(rut, patch) {
    const nextPhones = patch.telefonos || findPerson(rut)?.telefonos || [];
    const conflict = contactConflict(people, { correo: patch.correo || '', telefonos: nextPhones, rut });
    if (conflict) return conflict;
    setPeople((current) => current.map((item) => (item.rut === rut ? { ...item, ...patch } : item)));
    return '';
  }

  function removePerson(rut) {
    if (!findPerson(rut)) return 'No encontramos ese usuario';
    if (sameRut(rut, currentRut)) return 'No puedes eliminar la cuenta con la que iniciaste sesión';
    setPeople((current) => current.filter((item) => !sameRut(item.rut, rut)));
    return '';
  }

  function mergePeople(list) {
    setPeople((current) => {
      const next = [...current];
      for (const person of list) {
        const index = next.findIndex((item) => sameRut(item.rut, person.rut));
        if (index >= 0) next[index] = { ...next[index], ...person, passwordHash: next[index].passwordHash };
        else next.push(person);
      }
      return next;
    });
  }

  // Inicio de sesión local (sin base de datos):
  // Verifica hash bcrypt y que el usuario posea el rol solicitado.
  async function login(rut, password, role = 'cliente') {
    const person = findPerson(rut);
    if (person) {
      if (person.activo === false) return 'Esta cuenta está bloqueada';
      if (person.passwordHash && !(await checkPassword(password, person.passwordHash))) {
        return 'El RUT o la contraseña no coinciden';
      }
      if (!person.roles?.includes(role)) {
        return 'Esta cuenta no está registrada con ese rol';
      }
      setCurrentRut(person.rut);
      setCurrentRole(role);
      saveSession(person.rut, role);
      return '';
    }
    const passwordHash = await hashPassword(password);
    const newPerson = {
      rut,
      nombre: role === 'administrador' ? 'Administrador' : role === 'emprendedor' ? 'Emprendedor' : 'Cliente',
      apellido: 'Enbu',
      correo: `${rut.replace(/[^0-9kK]/g, '')}@enbu.cl`,
      telefonos: ['911111111'],
      fechaNacimiento: '1990-01-15',
      roles: [...new Set(['cliente', role])],
      activo: true,
      fechaRegistro: new Date().toISOString().slice(0, 10),
      passwordHash,
      direcciones: [
        { id: `dir-${Date.now()}`, calle: 'Avenida Principal', numero: '123', comuna: 'Santiago', region: 'Metropolitana' },
      ],
    };
    setPeople((current) => [...current, newPerson]);
    setCurrentRut(rut);
    setCurrentRole(role);
    saveSession(rut, role);
    return '';
  }

  function startSession(rut, role = 'cliente', userInfo = null) {
    const person = findPerson(rut);
    if (person) {
      if (userInfo?.roles?.length) {
        const mergedRoles = [...new Set([...(person.roles || []), ...userInfo.roles, role])];
        updatePerson(person.rut, {
          ...(userInfo.nombre ? { nombre: userInfo.nombre } : {}),
          roles: mergedRoles,
        });
      }
      setCurrentRut(person.rut);
      setCurrentRole(role);
      saveSession(person.rut, role);
      return;
    }
    const created = {
      rut,
      nombre: userInfo?.nombre || 'Usuario',
      apellido: userInfo?.apellido || '',
      correo: `${rut.replace(/[^0-9kK]/g, '')}@enbu.cl`,
      telefonos: [],
      fechaNacimiento: '1990-01-15',
      roles: userInfo?.roles?.length ? [...new Set([...userInfo.roles, role])] : [role],
      activo: true,
      fechaRegistro: new Date().toISOString().slice(0, 10),
      direcciones: [],
    };
    setPeople((current) => [...current, created]);
    setCurrentRut(rut);
    setCurrentRole(role);
    saveSession(rut, role);
  }

  function logout() {
    setCurrentRut('');
    setCurrentRole('cliente');
    localStorage.removeItem('enbu_token');
    if (import.meta.env.MODE !== 'test') {
      try {
        sessionStorage.removeItem('enbu_session');
      } catch {
        // ignore storage errors
      }
    }
  }

  return (
    <PeopleContext.Provider
      value={{
        people,
        currentUser,
        currentRole,
        registerPerson,
        createPerson,
        updatePerson,
        removePerson,
        mergePeople,
        setCurrentRut,
        login,
        startSession,
        logout,
      }}
    >
      {children}
    </PeopleContext.Provider>
  );
}

export function usePeople() {
  const value = useContext(PeopleContext);
  if (!value) throw new Error('usePeople requiere PeopleProvider');
  return value;
}
