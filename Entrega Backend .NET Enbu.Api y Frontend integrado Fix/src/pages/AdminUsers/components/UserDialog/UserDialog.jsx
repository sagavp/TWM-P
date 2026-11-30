import { useState } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { ROLES } from '../../../../context/People/People';
import { hashPasswordSync } from '../../../../utils/password/password';
import { formatRut, rutLimitMessage } from '../../../../utils/rut/rut';
import {
  MIN_BIRTH_DATE,
  birthDateMessage,
  confirmPasswordMessage,
  emailMessage,
  nameMessage,
  passwordMessage,
  phoneMessage,
  sanitizeDigits,
  sanitizeName,
  todayIso,
} from '../../../../utils/validators/validators';

function toInitial(user) {
  const roles = user?.roles?.length ? user.roles : ['cliente'];
  return {
    nombre: user?.nombre || '',
    apellido: user?.apellido || '',
    rut: user?.rut || '',
    correo: user?.correo || '',
    telefono: user?.telefonos?.[0] || '',
    fechaNacimiento: String(user?.fechaNacimiento || '').slice(0, 10),
    roles: {
      cliente: roles.includes('cliente'),
      emprendedor: roles.includes('emprendedor'),
      administrador: roles.includes('administrador'),
    },
    activo: user?.activo !== false,
    password: '',
    confirmPassword: '',
  };
}

function UserForm({ user, onClose, onSave }) {
  const isEditing = Boolean(user?.rut);
  const [form, setForm] = useState(() => toInitial(user));
  const [submitted, setSubmitted] = useState(false);

  const selectedRoles = ROLES.filter((role) => form.roles[role]);

  const nombreErr = submitted ? nameMessage(form.nombre, 'nombre') : '';
  const apellidoErr = submitted ? nameMessage(form.apellido, 'apellido') : '';
  const rutErr = submitted ? (!form.rut.trim() ? 'Ingresa el RUT' : rutLimitMessage(form.rut)) : '';
  const correoErr = submitted ? emailMessage(form.correo) : '';
  const phoneErr = submitted ? phoneMessage(form.telefono) : '';
  const birthErr = submitted ? birthDateMessage(form.fechaNacimiento) : '';
  const rolesErr = submitted && selectedRoles.length === 0 ? 'Elige al menos un rol' : '';
  const passRequired = !isEditing || Boolean(form.password || form.confirmPassword);
  const passErr = submitted && passRequired ? passwordMessage(form.password) : '';
  const confirmErr = submitted && passRequired ? confirmPasswordMessage(form.password, form.confirmPassword) : '';

  function setField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    const hasError =
      Boolean(nameMessage(form.nombre, 'nombre')) ||
      Boolean(nameMessage(form.apellido, 'apellido')) ||
      !form.rut.trim() ||
      Boolean(rutLimitMessage(form.rut)) ||
      Boolean(emailMessage(form.correo)) ||
      Boolean(phoneMessage(form.telefono)) ||
      Boolean(birthDateMessage(form.fechaNacimiento)) ||
      selectedRoles.length === 0 ||
      (passRequired &&
        (Boolean(passwordMessage(form.password)) || Boolean(confirmPasswordMessage(form.password, form.confirmPassword))));

    if (hasError) return;

    const payload = {
      rut: form.rut.trim(),
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      correo: form.correo.trim(),
      telefonos: [form.telefono.trim()],
      fechaNacimiento: form.fechaNacimiento,
      roles: selectedRoles,
      activo: form.activo,
    };
    if (form.password.trim()) {
      payload.password = form.password;
      payload.passwordHash = hashPasswordSync(form.password);
    } else if (user?.passwordHash) {
      payload.passwordHash = user.passwordHash;
    }
    const logPayload = { ...payload };
    delete logPayload.password;
    console.log({ tipo: isEditing ? 'actualizar_usuario' : 'crear_usuario', ...logPayload });
    onSave(payload, isEditing);
  }

  return (
    <Stack component="form" onSubmit={handleSubmit} noValidate spacing={2} sx={{ pt: 1 }}>
      <TextField
        label="Nombre"
        value={form.nombre}
        onChange={(event) => setField('nombre', sanitizeName(event.target.value))}
        error={Boolean(nombreErr)}
        helperText={nombreErr || undefined}
        fullWidth
      />
      <TextField
        label="Apellido"
        value={form.apellido}
        onChange={(event) => setField('apellido', sanitizeName(event.target.value))}
        error={Boolean(apellidoErr)}
        helperText={apellidoErr || undefined}
        fullWidth
      />
      <TextField
        label="RUT"
        value={form.rut}
        disabled={isEditing}
        onChange={(event) => setField('rut', formatRut(event.target.value))}
        error={Boolean(rutErr)}
        helperText={rutErr || undefined}
        fullWidth
      />
      <TextField
        label="Correo Electrónico"
        type="email"
        value={form.correo}
        onChange={(event) => setField('correo', event.target.value)}
        error={Boolean(correoErr)}
        helperText={correoErr || undefined}
        fullWidth
      />
      <TextField
        label="Teléfono"
        value={form.telefono}
        onChange={(event) => setField('telefono', sanitizeDigits(event.target.value, 9))}
        error={Boolean(phoneErr)}
        helperText={phoneErr || undefined}
        inputProps={{ inputMode: 'numeric', maxLength: 9 }}
        fullWidth
      />
      <TextField
        label="Fecha De Nacimiento"
        type="date"
        value={form.fechaNacimiento}
        onChange={(event) => setField('fechaNacimiento', event.target.value)}
        error={Boolean(birthErr)}
        helperText={birthErr || undefined}
        InputLabelProps={{ shrink: true }}
        inputProps={{ min: MIN_BIRTH_DATE, max: todayIso() }}
        fullWidth
      />

      <FormControl error={Boolean(rolesErr)}>
        <FormLabel>Roles</FormLabel>
        <FormGroup row>
          {ROLES.map((role) => (
            <FormControlLabel
              key={role}
              control={
                <Checkbox
                  checked={form.roles[role]}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      roles: { ...current.roles, [role]: event.target.checked },
                    }))
                  }
                />
              }
              label={role.charAt(0).toUpperCase() + role.slice(1)}
            />
          ))}
        </FormGroup>
        {rolesErr ? <FormHelperText>{rolesErr}</FormHelperText> : null}
      </FormControl>

      <FormControlLabel
        control={
          <Switch
            checked={form.activo}
            onChange={(event) => setField('activo', event.target.checked)}
          />
        }
        label={form.activo ? 'Cuenta Activa' : 'Cuenta Bloqueada'}
      />

      <TextField
        label={isEditing ? 'Nueva Contraseña (Opcional)' : 'Contraseña'}
        type="password"
        value={form.password}
        onChange={(event) => setField('password', event.target.value)}
        error={Boolean(passErr)}
        helperText={passErr || undefined}
        fullWidth
      />
      <TextField
        label="Confirmar Contraseña"
        type="password"
        value={form.confirmPassword}
        onChange={(event) => setField('confirmPassword', event.target.value)}
        error={Boolean(confirmErr)}
        helperText={confirmErr || undefined}
        fullWidth
      />

      <DialogActions sx={{ px: 0 }}>
        <Button onClick={onClose} sx={{ minHeight: 44 }}>
          Cancelar
        </Button>
        <Button type="submit" variant="contained" sx={{ minHeight: 44 }}>
          Guardar Usuario
        </Button>
      </DialogActions>
    </Stack>
  );
}

export default function UserDialog({ open, user, onClose, onSave }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{user?.rut ? 'Editar Usuario' : 'Nuevo Usuario'}</DialogTitle>
      <DialogContent>
        {open ? <UserForm key={user?.rut || 'new'} user={user} onClose={onClose} onSave={onSave} /> : null}
      </DialogContent>
    </Dialog>
  );
}
