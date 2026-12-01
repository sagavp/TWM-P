import { useEffect, useMemo, useState } from 'react';
import Add from '@mui/icons-material/Add';
import Block from '@mui/icons-material/Block';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import Edit from '@mui/icons-material/Edit';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import AdminLayout from '../../components/templates/AdminLayout/AdminLayout';
import { useNotify } from '../../context/Notification/Notification';
import { ROLES, usePeople } from '../../context/People/People';
import { api } from '../../services/api/api';
import { sameRut } from '../../utils/rut/rut';
import UserDialog from './components/UserDialog/UserDialog';

export default function AdminUsers() {
  const { currentUser } = usePeople();
  const notify = useNotify();
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('todos');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    api('/api/admin/usuarios')
      .then((rows) => {
        setUsers(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        setUsers([]);
        notify.error(err?.message || 'No se pudieron cargar los usuarios');
      });
  }, []);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return users.filter((person) => {
      const roleOk = roleFilter === 'todos' || (person.roles || []).includes(roleFilter);
      const fullName = `${person.nombre || ''} ${person.apellido || ''}`.toLowerCase();
      const textOk =
        !text ||
        String(person.rut || '').toLowerCase().includes(text) ||
        fullName.includes(text) ||
        String(person.correo || '').toLowerCase().includes(text);
      return roleOk && textOk;
    });
  }, [users, query, roleFilter]);

  async function handleSave(payload, isEditing) {
    if (isEditing) {
      try {
        const updated = await api(`/api/admin/usuarios/${encodeURIComponent(payload.rut)}`, {
          method: 'PUT',
          body: JSON.stringify({ ...payload, telefono: payload.telefonos?.[0] }),
        });
        if (!updated) {
          notify.error('No se pudo conectar con el servidor para actualizar el usuario');
          return;
        }
        setUsers((current) =>
          current.map((item) => (sameRut(item.rut, updated.rut || payload.rut) ? updated : item)),
        );
        notify.success('Usuario actualizado con éxito');
      } catch (err) {
        notify.error(err?.message || 'No se pudo actualizar el usuario');
        return;
      }
    } else {
      try {
        const created = await api('/api/admin/usuarios', {
          method: 'POST',
          body: JSON.stringify({ ...payload, telefono: payload.telefonos?.[0] }),
        });
        if (!created) {
          notify.error('No se pudo conectar con el servidor para crear el usuario');
          return;
        }
        setUsers((current) => [...current, created]);
        notify.success('Usuario creado con éxito');
      } catch (err) {
        notify.error(err?.message || 'No se pudo crear el usuario');
        return;
      }
    }
    setDialogOpen(false);
    setDraft(null);
  }

  async function toggleActive(person) {
    if (currentUser && sameRut(person.rut, currentUser.rut)) {
      notify.error('No puedes bloquear tu propia cuenta');
      return;
    }
    const nextActivo = person.activo === false;
    console.log({ tipo: 'estado_usuario', rut: person.rut, activo: nextActivo });
    try {
      const updated = await api(`/api/admin/usuarios/${encodeURIComponent(person.rut)}`, {
        method: 'PUT',
        body: JSON.stringify({ ...person, telefono: person.telefonos?.[0], activo: nextActivo }),
      });
      if (!updated) {
        notify.error('No se pudo conectar con el servidor para actualizar el estado');
        return;
      }
      setUsers((current) =>
        current.map((item) => (sameRut(item.rut, person.rut) ? updated : item)),
      );
      notify.success(nextActivo ? 'Usuario activado con éxito' : 'Usuario bloqueado con éxito');
    } catch (err) {
      notify.error(err?.message || 'No se pudo actualizar el estado');
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    if (currentUser && sameRut(pendingDelete.rut, currentUser.rut)) {
      notify.error('No puedes eliminar la cuenta con la que iniciaste sesión');
      setPendingDelete(null);
      return;
    }
    console.log({ tipo: 'eliminar_usuario', rut: pendingDelete.rut });
    try {
      const res = await api(`/api/admin/usuarios/${encodeURIComponent(pendingDelete.rut)}`, {
        method: 'DELETE',
      });
      if (!res) {
        notify.error('No se pudo conectar con el servidor para eliminar el usuario');
        setPendingDelete(null);
        return;
      }
      setUsers((current) => current.filter((item) => !sameRut(item.rut, pendingDelete.rut)));
      notify.success('Usuario eliminado con éxito');
      setPendingDelete(null);
    } catch (err) {
      notify.error(err?.message || 'No se pudo eliminar el usuario');
      setPendingDelete(null);
    }
  }

  return (
    <AdminLayout
      title="Gestión De Usuarios Registrados"
      actions={
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setDraft(null);
            setDialogOpen(true);
          }}
        >
          Nuevo Usuario
        </Button>
      }
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
        <TextField
          placeholder="Buscar por RUT, nombre o correo"
          inputProps={{ 'aria-label': 'Buscar usuarios' }}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          size="small"
          sx={{ flex: '1 1 260px', bgcolor: 'background.paper' }}
        />
        <TextField
          select
          size="small"
          label="Rol"
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
          SelectProps={{ native: true }}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 180, bgcolor: 'background.paper' }}
        >
          <option value="todos">Todos Los Roles</option>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {role.charAt(0).toUpperCase() + role.slice(1)}
            </option>
          ))}
        </TextField>
      </Box>

      <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden', boxShadow: 1 }}>
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: 'primary.main' }}>
              {['RUT', 'Nombre', 'Correo', 'Teléfono', 'Roles', 'Estado', 'Acciones'].map((header) => (
                <TableCell key={header} sx={{ fontWeight: 700, color: 'primary.contrastText' }}>
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  No Hay Resultados
                </TableCell>
              </TableRow>
            ) : (
              visible.map((person) => (
                <TableRow key={person.rut}>
                  <TableCell>{person.rut}</TableCell>
                  <TableCell>{`${person.nombre || ''} ${person.apellido || ''}`.trim()}</TableCell>
                  <TableCell>{person.correo}</TableCell>
                  <TableCell>{(person.telefonos || [])[0] || '—'}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {(person.roles || []).map((role) => (
                        <Chip key={role} label={role} size="small" />
                      ))}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={person.activo === false ? 'Bloqueado' : 'Activo'}
                      color={person.activo === false ? 'error' : 'success'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton
                      aria-label={`Editar ${person.rut}`}
                      onClick={() => {
                        setDraft(person);
                        setDialogOpen(true);
                      }}
                    >
                      <Edit />
                    </IconButton>
                    <IconButton
                      aria-label={person.activo === false ? `Activar ${person.rut}` : `Bloquear ${person.rut}`}
                      onClick={() => toggleActive(person)}
                    >
                      {person.activo === false ? <CheckCircleOutline /> : <Block />}
                    </IconButton>
                    <IconButton
                      aria-label={`Eliminar ${person.rut}`}
                      onClick={() => setPendingDelete(person)}
                    >
                      <DeleteOutline />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Box>

      <UserDialog
        open={dialogOpen}
        user={draft}
        onClose={() => {
          setDialogOpen(false);
          setDraft(null);
        }}
        onSave={handleSave}
      />

      <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
        <DialogTitle>Eliminar Usuario</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`¿Eliminar al usuario ${pendingDelete?.nombre || ''} (${pendingDelete?.rut || ''})?`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)}>Cancelar</Button>
          <Button variant="contained" onClick={confirmDelete}>
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
