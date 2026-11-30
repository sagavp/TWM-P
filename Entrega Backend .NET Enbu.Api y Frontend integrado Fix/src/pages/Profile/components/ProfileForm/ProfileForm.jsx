import { useContext, useEffect, useState } from 'react';
import Add from '@mui/icons-material/Add';
import Delete from '@mui/icons-material/Delete';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useNotify } from '../../../../context/Notification/Notification';
import { PeopleContext, contactConflict } from '../../../../context/People/People';
import { api } from '../../../../services/api/api';
import { hashPasswordSync } from '../../../../utils/password/password';
import { comunasOf, zones } from '../../../../utils/shipping/shipping';
import { formatRut, rutLimitMessage } from '../../../../utils/rut/rut';
import {
  MIN_BIRTH_DATE,
  passwordMessage,
  sanitizeDigits,
  sanitizeName,
  sanitizeStreet,
  todayIso,
} from '../../../../utils/validators/validators';

function isFutureDate(value) {
  if (!value) return false;
  const birth = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return birth > today;
}

function isAdult(value) {
  if (!value || isFutureDate(value)) return false;
  const birth = new Date(`${value}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 18;
}

function duplicateIndexes(values) {
  const seen = new Map();
  const duplicates = new Set();
  values.forEach((value, index) => {
    const key = value.trim().toLowerCase();
    if (!key) return;
    if (seen.has(key)) {
      duplicates.add(seen.get(key));
      duplicates.add(index);
    } else {
      seen.set(key, index);
    }
  });
  return duplicates;
}

const actionButtonSx = {
  bgcolor: 'primary.main',
  color: 'primary.contrastText',
  width: 40,
  height: 40,
  '&:hover': { bgcolor: 'primary.dark' },
};

export default function ProfileForm() {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [rut, setRut] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefonos, setTelefonos] = useState(['', '']);
  const [direcciones, setDirecciones] = useState([
    { calle: '', numero: '', comuna: '', region: '' },
    { calle: '', numero: '', comuna: '', region: '' },
  ]);
  const [claveActual, setClaveActual] = useState('');
  const [claveNueva, setClaveNueva] = useState('');
  const [claveConfirma, setClaveConfirma] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [conflict, setConflict] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);
  const people = useContext(PeopleContext);
  const notify = useNotify();

  const adult = isAdult(fechaNacimiento);
  const futureBirth = isFutureDate(fechaNacimiento);
  const duplicatedPhones = duplicateIndexes(telefonos);

  function empty(value) {
    return submitted && value.trim() === '';
  }

  function updateList(list, setList, index, value) {
    const next = [...list];
    next[index] = value;
    setList(next);
  }

  function addItem(list, setList) {
    setList([...list, '']);
  }

  function removeItem(list, setList, index) {
    if (list.length === 1) return;
    setList(list.filter((_, itemIndex) => itemIndex !== index));
  }

  function updateAddress(index, field, value) {
    setDirecciones((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setStatusMessage(null);
    const taken = people
      ? contactConflict(people.people, { correo, telefonos, rut: rut.trim() })
      : '';
    setConflict(taken);
    const changingPassword = claveActual || claveNueva || claveConfirma;
    if (changingPassword) {
      const passErr = passwordMessage(claveNueva);
      if (passErr || claveNueva !== claveConfirma) {
        const msg = passErr || 'Las contraseñas no coinciden';
        notify.error(msg);
        setStatusMessage({ severity: 'error', text: msg });
        return;
      }
    }
    if (taken || futureBirth || (rut.trim() && rutLimitMessage(rut))) {
      const msg = taken || (rut.trim() && rutLimitMessage(rut)) || 'La fecha de nacimiento no puede ser futura';
      notify.error(msg);
      setStatusMessage({ severity: 'error', text: msg });
      return;
    }
    const payload = {
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      rut: rut.trim(),
      fechaNacimiento,
      esMayorDeEdad: adult,
      correo: correo.trim(),
      telefonos: telefonos.map((telefono) => telefono.trim()),
      direcciones: direcciones.map((direccion) => ({
        calle: direccion.calle.trim(),
        numero: direccion.numero.trim(),
        comuna: direccion.comuna,
        region: direccion.region,
      })),
    };
    const logPayload = { ...payload };
    if (changingPassword) {
      const passwordHash = hashPasswordSync(claveNueva);
      payload.claveActualizada = true;
      payload.password = claveNueva;
      payload.passwordHash = passwordHash;
      logPayload.claveActualizada = true;
      logPayload.passwordHash = passwordHash;
    }
    console.log(logPayload);
    if (rut.trim()) {
      people?.updatePerson(rut.trim(), {
        ...payload,
        telefonos: payload.telefonos,
      });
    }
    api('/api/usuarios/me', { method: 'PUT', body: JSON.stringify(payload) }).catch(() => {});
    if (changingPassword) {
      api('/api/usuarios/me/clave', {
        method: 'PUT',
        body: JSON.stringify({ actual: claveActual, nueva: claveNueva }),
      }).catch(() => {});
    }
    setStatusMessage({ severity: 'success', text: 'Perfil actualizado con éxito' });
    notify.success('Perfil actualizado con éxito');
  }

  useEffect(() => {
    api('/api/usuarios/me').then((me) => {
      if (!me) return;
      setNombre(me.nombre || '');
      setApellido(me.apellido || '');
      setRut(me.rut || '');
      setFechaNacimiento(String(me.fechaNacimiento || '').slice(0, 10));
      setCorreo(me.correo || '');
      if (me.telefonos?.length) setTelefonos(me.telefonos);
      if (me.direcciones?.length) {
        setDirecciones(
          me.direcciones.map((item) => ({
            id: item.id,
            calle: item.calle || '',
            numero: item.numero || '',
            comuna: item.comuna || '',
            region: item.region || '',
          })),
        );
      }
    }).catch(() => {});
  }, []);

  function renderRepeatable(list, setList, label, addLabel) {
    return list.map((value, index) => {
      const isLast = index === list.length - 1;
      const canRemove = list.length > 1;
      const duplicated = label === 'Teléfono' && duplicatedPhones.has(index);
      const missing = empty(value);
      let helperText;
      if (missing) helperText = `Ingresa ${label.toLowerCase()} ${index + 1}`;
      else if (duplicated) helperText = 'Este teléfono ya está ingresado';

      return (
        <Box
          key={`${label}-${index}`}
          sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', columnGap: 1 }}
        >
          <TextField
            name={`${label}-${index + 1}`}
            placeholder={`${label} ${index + 1}`}
            value={value}
            onChange={(event) =>
              updateList(
                list,
                setList,
                index,
                label === 'Teléfono' ? sanitizeDigits(event.target.value, 9) : event.target.value,
              )
            }
            error={missing || duplicated}
            helperText={helperText}
            inputProps={label === 'Teléfono' ? { inputMode: 'numeric', maxLength: 9 } : undefined}
            fullWidth
          />
          <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
            {isLast ? (
              <IconButton
                aria-label={addLabel}
                onClick={() => addItem(list, setList)}
                sx={{ ...actionButtonSx, borderRadius: '50%' }}
              >
                <Add />
              </IconButton>
            ) : null}
            {canRemove ? (
              <IconButton
                aria-label={`Eliminar ${label.toLowerCase()} ${index + 1}`}
                onClick={() => removeItem(list, setList, index)}
                sx={{ ...actionButtonSx, borderRadius: 1 }}
              >
                <Delete />
              </IconButton>
            ) : null}
          </Stack>
        </Box>
      );
    });
  }

  const birthHelper = empty(fechaNacimiento)
    ? 'Ingresa tu fecha de nacimiento'
    : futureBirth
      ? 'La fecha no puede ser futura'
      : fechaNacimiento && !adult
        ? 'Eres menor de edad; algunas compras pueden estar restringidas'
        : undefined;

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      noValidate
      spacing={2.5}
      sx={{ width: '100%', maxWidth: 592, mx: 'auto' }}
    >
      <TextField
        name="nombre"
        placeholder="Nombre"
        value={nombre}
        onChange={(event) => setNombre(sanitizeName(event.target.value))}
        error={empty(nombre)}
        helperText={empty(nombre) ? 'Ingresa tu nombre' : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="apellido"
        placeholder="Apellido"
        value={apellido}
        onChange={(event) => setApellido(sanitizeName(event.target.value))}
        error={empty(apellido)}
        helperText={empty(apellido) ? 'Ingresa tu apellido' : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="rut"
        placeholder="Rut"
        value={rut}
        onChange={(event) => setRut(formatRut(event.target.value))}
        error={empty(rut) || Boolean(submitted && rutLimitMessage(rut))}
        helperText={empty(rut) ? 'Ingresa tu Rut' : submitted ? rutLimitMessage(rut) || undefined : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="fechaNacimiento"
        label="Fecha De Nacimiento"
        type="date"
        value={fechaNacimiento}
        onChange={(event) => setFechaNacimiento(event.target.value)}
        error={empty(fechaNacimiento) || futureBirth}
        helperText={birthHelper}
        fullWidth
        InputLabelProps={{ shrink: true }}
        inputProps={{ min: MIN_BIRTH_DATE, max: todayIso() }}
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="correo"
        type="email"
        placeholder="Correo Electrónico"
        value={correo}
        onChange={(event) => setCorreo(event.target.value)}
        error={empty(correo) || (submitted && correo.trim() !== '' && !/^\S+@\S+\.\S+$/.test(correo.trim()))}
        helperText={
          empty(correo)
            ? 'Ingresa tu correo electrónico'
            : submitted && correo.trim() !== '' && !/^\S+@\S+\.\S+$/.test(correo.trim())
              ? 'Ingresa un correo válido'
              : undefined
        }
        fullWidth
        sx={{ maxWidth: 480 }}
      />

      {renderRepeatable(telefonos, setTelefonos, 'Teléfono', 'Agregar teléfono')}
      {conflict ? <Typography color="error">{conflict}</Typography> : null}
      {direcciones.map((direccion, index) => (
        <Box key={`direccion-${index}`} sx={{ display: 'grid', gap: 1, maxWidth: 480 }}>
          <TextField
            placeholder={`Calle ${index + 1}`}
            value={direccion.calle}
            onChange={(event) => updateAddress(index, 'calle', sanitizeStreet(event.target.value))}
            fullWidth
          />
          <TextField
            placeholder={`Número ${index + 1}`}
            value={direccion.numero}
            onChange={(event) => updateAddress(index, 'numero', sanitizeDigits(event.target.value, 5))}
            inputProps={{ inputMode: 'numeric', maxLength: 5 }}
            fullWidth
          />
          <TextField
            select
            label={`Región ${index + 1}`}
            value={direccion.region}
            onChange={(event) => updateAddress(index, 'region', event.target.value)}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            fullWidth
          >
            <option value=""> </option>
            {zones.map((zone) => (
              <option key={zone.region} value={zone.region}>
                {zone.region}
              </option>
            ))}
          </TextField>
          <TextField
            select
            label={`Comuna ${index + 1}`}
            value={direccion.comuna}
            onChange={(event) => updateAddress(index, 'comuna', event.target.value)}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            fullWidth
          >
            <option value=""> </option>
            {comunasOf(direccion.region).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </TextField>
          {direcciones.length > 1 ? (
            <Button onClick={() => setDirecciones((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
              {`Eliminar dirección ${index + 1}`}
            </Button>
          ) : null}
        </Box>
      ))}
      <Button onClick={() => setDirecciones((current) => [...current, { calle: '', numero: '', comuna: '', region: '' }])}>
        Agregar dirección
      </Button>
      <TextField
        type="password"
        placeholder="Contraseña Actual"
        value={claveActual}
        onChange={(event) => setClaveActual(event.target.value)}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        type="password"
        placeholder="Nueva Contraseña"
        value={claveNueva}
        onChange={(event) => setClaveNueva(event.target.value)}
        error={submitted && Boolean(claveNueva) && claveNueva !== claveConfirma}
        helperText={submitted && claveNueva && claveNueva !== claveConfirma ? 'Las contraseñas no coinciden' : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        type="password"
        placeholder="Confirmar Nueva Contraseña"
        value={claveConfirma}
        onChange={(event) => setClaveConfirma(event.target.value)}
        fullWidth
        sx={{ maxWidth: 480 }}
      />

      {statusMessage ? (
        <Alert severity={statusMessage.severity} sx={{ maxWidth: 480 }}>
          {statusMessage.text}
        </Alert>
      ) : null}

      <Button type="submit" variant="contained" sx={{ width: 280, alignSelf: 'center' }}>
        Guardar Cambios
      </Button>
    </Stack>
  );
}
