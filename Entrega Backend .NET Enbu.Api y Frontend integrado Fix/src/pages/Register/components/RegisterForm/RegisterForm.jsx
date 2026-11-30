import { useContext, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { useNotify } from '../../../../context/Notification/Notification';
import { PeopleContext, contactConflict, isAdult } from '../../../../context/People/People';
import { api } from '../../../../services/api/api';
import { hashPasswordSync } from '../../../../utils/password/password';
import { comunasOf, zones } from '../../../../utils/shipping/shipping';
import { formatRut, rutLimitMessage } from '../../../../utils/rut/rut';
import {
  CHILE_PHONE_PREFIX,
  MIN_BIRTH_DATE,
  birthDateMessage,
  confirmPasswordMessage,
  emailMessage,
  formatChileanPhone,
  nameMessage,
  passwordMessage,
  phoneMessage,
  sanitizeDigits,
  sanitizeName,
  sanitizeStreet,
  streetMessage,
  streetNumberMessage,
  todayIso,
} from '../../../../utils/validators/validators';

export default function RegisterForm() {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [rut, setRut] = useState('');
  const [correo, setCorreo] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefono, setTelefono] = useState(CHILE_PHONE_PREFIX);
  const [calle, setCalle] = useState('');
  const [numero, setNumero] = useState('');
  const [region, setRegion] = useState('');
  const [comuna, setComuna] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [conflict, setConflict] = useState('');
  const [serverError, setServerError] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);
  const people = useContext(PeopleContext);
  const notify = useNotify();

  const nombreErr = submitted ? nameMessage(nombre, 'nombre') : '';
  const apellidoErr = submitted ? nameMessage(apellido, 'apellido') : '';
  const rutErr = submitted ? (!rut.trim() ? 'Ingresa tu Rut' : rutLimitMessage(rut)) : '';
  const correoErr = submitted ? emailMessage(correo) : '';
  const birthErr = submitted ? birthDateMessage(fechaNacimiento) : '';
  const phoneErr = submitted ? phoneMessage(telefono) : '';
  const calleErr = submitted ? streetMessage(calle) : '';
  const numeroErr = submitted ? streetNumberMessage(numero) : '';
  const regionErr = submitted && !region ? 'Elige la región' : '';
  const comunaErr = submitted && !comuna ? 'Elige la comuna' : '';
  const passErr = submitted ? passwordMessage(password) : '';
  const confirmErr = submitted ? confirmPasswordMessage(password, confirmPassword) : '';

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setStatusMessage(null);
    const hasFieldError =
      Boolean(nameMessage(nombre, 'nombre')) ||
      Boolean(nameMessage(apellido, 'apellido')) ||
      !rut.trim() ||
      Boolean(rutLimitMessage(rut)) ||
      Boolean(emailMessage(correo)) ||
      Boolean(birthDateMessage(fechaNacimiento)) ||
      Boolean(phoneMessage(telefono)) ||
      Boolean(streetMessage(calle)) ||
      Boolean(streetNumberMessage(numero)) ||
      !region ||
      !comuna ||
      Boolean(passwordMessage(password)) ||
      Boolean(confirmPasswordMessage(password, confirmPassword));

    const taken = people
      ? contactConflict(people.people, { correo, telefonos: [telefono], rut })
      : '';
    setConflict(taken);
    if (hasFieldError || taken) {
      const msg = taken || 'No se pudo completar el registro. Revisa los campos marcados';
      setStatusMessage({ severity: 'error', text: msg });
      notify.error(msg);
      return;
    }

    const passwordHash = hashPasswordSync(password);
    const person = {
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      rut: rut.trim(),
      correo: correo.trim(),
      fechaNacimiento,
      esMayorDeEdad: isAdult(fechaNacimiento),
      telefono: telefono.trim(),
      direccion: { calle: calle.trim(), numero: numero.trim(), comuna, region },
      roles: ['cliente'],
      passwordHash,
    };
    console.log(person);
    try {
      await api('/api/auth/registro', {
        method: 'POST',
        body: JSON.stringify({ ...person, password }),
      });
    } catch (err) {
      if (err?.status) {
        const msg = err.message || 'No se pudo completar el registro';
        setServerError(msg);
        setStatusMessage({ severity: 'error', text: msg });
        notify.error(msg);
        return;
      }
    }
    people?.registerPerson({
      ...person,
      password,
      telefonos: [telefono.trim()],
      direcciones: [{ id: `dir-${Date.now()}`, calle: calle.trim(), numero: numero.trim(), comuna, region }],
    });
    setServerError('');
    setStatusMessage({ severity: 'success', text: 'Cuenta registrada con éxito' });
    notify.success('Cuenta registrada con éxito');
  }

  function passwordAdornment(visible, setVisible, label) {
    return (
      <InputAdornment position="end">
        <IconButton
          aria-label={visible ? `Ocultar ${label}` : `Mostrar ${label}`}
          onClick={() => setVisible((current) => !current)}
          edge="end"
        >
          {visible ? <Visibility /> : <VisibilityOff />}
        </IconButton>
      </InputAdornment>
    );
  }

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
    noValidate
      sx={{
        width: '100%',
        maxWidth: 960,
        mx: 'auto',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        gap: 2.5,
        alignItems: 'start',
      }}
    >
      <TextField
        name="nombre"
        placeholder="Nombre"
        value={nombre}
        onChange={(event) => setNombre(sanitizeName(event.target.value))}
        error={Boolean(nombreErr)}
        helperText={nombreErr || undefined}
        fullWidth
        autoComplete="given-name"
      />
      <TextField
        name="apellido"
        placeholder="Apellido"
        value={apellido}
        onChange={(event) => setApellido(sanitizeName(event.target.value))}
        error={Boolean(apellidoErr)}
        helperText={apellidoErr || undefined}
        fullWidth
        autoComplete="family-name"
      />
      <TextField
        name="rut"
        placeholder="Rut"
        value={rut}
        onChange={(event) => setRut(formatRut(event.target.value))}
        error={Boolean(rutErr)}
        helperText={rutErr || undefined}
        fullWidth
      />
      <TextField
        name="correo"
        type="email"
        placeholder="Correo Electrónico"
        value={correo}
        onChange={(event) => setCorreo(event.target.value)}
        error={Boolean(correoErr)}
        helperText={correoErr || undefined}
        fullWidth
        autoComplete="email"
      />
      <TextField
        name="fechaNacimiento"
        label="Fecha De Nacimiento"
        type="date"
        value={fechaNacimiento}
        onChange={(event) => setFechaNacimiento(event.target.value)}
        error={Boolean(birthErr)}
        helperText={birthErr || undefined}
        InputLabelProps={{ shrink: true }}
        inputProps={{ min: MIN_BIRTH_DATE, max: todayIso() }}
        fullWidth
      />
      <TextField
        name="telefono"
        placeholder="Teléfono"
        value={telefono}
        onChange={(event) => setTelefono(formatChileanPhone(event.target.value))}
        error={Boolean(phoneErr || conflict)}
        helperText={phoneErr || conflict || undefined}
        inputProps={{ inputMode: 'numeric', maxLength: 12 }}
        fullWidth
      />
      <TextField
        name="calle"
        placeholder="Calle"
        value={calle}
        onChange={(event) => setCalle(sanitizeStreet(event.target.value))}
        error={Boolean(calleErr)}
        helperText={calleErr || undefined}
        fullWidth
      />
      <TextField
        name="numero"
        placeholder="Número"
        value={numero}
        onChange={(event) => setNumero(sanitizeDigits(event.target.value, 5))}
        error={Boolean(numeroErr)}
        helperText={numeroErr || undefined}
        inputProps={{ inputMode: 'numeric', maxLength: 5 }}
        fullWidth
      />
      <TextField
        select
        label="Región"
        value={region}
        onChange={(event) => {
          setRegion(event.target.value);
          setComuna('');
        }}
        SelectProps={{ native: true }}
        InputLabelProps={{ shrink: true }}
        error={Boolean(regionErr)}
        helperText={regionErr || undefined}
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
        label="Comuna"
        value={comuna}
        onChange={(event) => setComuna(event.target.value)}
        SelectProps={{ native: true }}
        InputLabelProps={{ shrink: true }}
        error={Boolean(comunaErr)}
        helperText={comunaErr || undefined}
        fullWidth
      >
        <option value=""> </option>
        {comunasOf(region).map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </TextField>
      <TextField
        name="password"
        placeholder="Contraseña"
        type={showPassword ? 'text' : 'password'}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={Boolean(passErr)}
        helperText={passErr || undefined}
        fullWidth
        autoComplete="new-password"
        InputProps={{
          endAdornment: passwordAdornment(showPassword, setShowPassword, 'contraseña'),
        }}
      />
      <TextField
        name="confirmPassword"
        placeholder="Confirmar Contraseña"
        type={showConfirmPassword ? 'text' : 'password'}
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        error={Boolean(confirmErr)}
        helperText={confirmErr || undefined}
        fullWidth
        autoComplete="new-password"
        InputProps={{
          endAdornment: passwordAdornment(
            showConfirmPassword,
            setShowConfirmPassword,
            'confirmación',
          ),
        }}
      />

      {statusMessage ? (
        <Alert severity={statusMessage.severity} sx={{ gridColumn: '1 / -1' }}>
          {statusMessage.text}
        </Alert>
      ) : null}
      {serverError && !statusMessage ? (
        <Typography color="error" align="center" sx={{ gridColumn: '1 / -1' }}>
          {serverError}
        </Typography>
      ) : null}
      <Button
        type="submit"
        variant="contained"
        sx={{ width: 280, justifySelf: 'center', gridColumn: '1 / -1' }}
      >
        Registrarse
      </Button>

      <Link
        component={RouterLink}
        to="/registro-empresa"
        underline="none"
        color="text.primary"
        align="center"
        sx={{ gridColumn: '1 / -1' }}
      >
        ¿Eres Empresa?
      </Link>
    </Box>
  );
}
