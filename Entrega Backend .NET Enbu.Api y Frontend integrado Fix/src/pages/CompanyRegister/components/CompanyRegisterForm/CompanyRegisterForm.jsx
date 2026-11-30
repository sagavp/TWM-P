import { useState } from 'react';
import Add from '@mui/icons-material/Add';
import Delete from '@mui/icons-material/Delete';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Checkbox from '@mui/material/Checkbox';
import FormGroup from '@mui/material/FormGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { useNotify } from '../../../../context/Notification/Notification';
import { api } from '../../../../services/api/api';
import { hashPasswordSync } from '../../../../utils/password/password';
import { formatRut, rutLimitMessage } from '../../../../utils/rut/rut';
import {
  companyNameMessage,
  emailMessage,
  nameMessage,
  passwordMessage,
  phoneMessage,
  sanitizeCompanyName,
  sanitizeDigits,
  sanitizeName,
  sanitizeStreet,
  streetMessage,
  urlMessage,
} from '../../../../utils/validators/validators';

export default function CompanyRegisterForm() {
  const [nombreEmpresa, setNombreEmpresa] = useState('');
  const [rutEmpresa, setRutEmpresa] = useState('');
  const [correo, setCorreo] = useState('');
  const [sitioWeb, setSitioWeb] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefonos, setTelefonos] = useState(['']);
  const [emprendedorNombre, setEmprendedorNombre] = useState('');
  const [emprendedorRun, setEmprendedorRun] = useState('');
  const [emprendedorTelefono, setEmprendedorTelefono] = useState('');
  const [emprendedorCorreo, setEmprendedorCorreo] = useState('');
  const [emprendedorDireccion, setEmprendedorDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tipos, setTipos] = useState({ productos: false, servicios: false });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [conflict, setConflict] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);
  const notify = useNotify();

  const confirmEmpty = submitted && confirmPassword.trim() === '';
  const mismatch = submitted && !confirmEmpty && password !== confirmPassword;
  const tipoNegocio = ['productos', 'servicios'].filter((tipo) => tipos[tipo]);
  const missingType = submitted && tipoNegocio.length === 0;

  function empty(value) {
    return submitted && value.trim() === '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setStatusMessage(null);
    const cleanPhones = telefonos.map((item) => item.trim()).filter(Boolean);
    const passwordHash = password.trim() ? hashPasswordSync(password) : '';
    const payload = {
      nombreEmpresa: nombreEmpresa.trim(),
      rutEmpresa: rutEmpresa.trim(),
      correo: correo.trim(),
      sitioWeb: sitioWeb.trim(),
      direccion: direccion.trim(),
      telefonos: cleanPhones,
      tipoNegocio,
      passwordHash,
      emprendedor: {
        nombre: emprendedorNombre.trim(),
        run: emprendedorRun.trim(),
        telefono: emprendedorTelefono.trim(),
        correo: emprendedorCorreo.trim(),
        direccion: emprendedorDireccion.trim(),
      },
    };
    console.log(payload);

    const reasons = [];
    const nombreEmpErr = companyNameMessage(nombreEmpresa);
    if (nombreEmpErr) reasons.push(`Nombre empresa: ${nombreEmpErr}`);
    if (!rutEmpresa.trim()) reasons.push('Falta el RUT de la empresa');
    else if (rutLimitMessage(rutEmpresa)) reasons.push(`RUT empresa: ${rutLimitMessage(rutEmpresa)}`);
    if (emailMessage(correo)) reasons.push(`Correo empresa: ${emailMessage(correo)}`);
    if (urlMessage(sitioWeb)) reasons.push(`Sitio web: ${urlMessage(sitioWeb)}`);
    if (direccion.trim() && streetMessage(direccion)) reasons.push(`Dirección local: ${streetMessage(direccion)}`);
    if (cleanPhones.length === 0) reasons.push('Ingresa al menos un teléfono de la empresa');
    else if (cleanPhones.some((item) => Boolean(phoneMessage(item)))) {
      reasons.push(`Teléfono empresa: ${phoneMessage(cleanPhones.find((item) => Boolean(phoneMessage(item))))}`);
    }
    const empNombreErr = nameMessage(emprendedorNombre, 'nombre del emprendedor');
    if (empNombreErr) reasons.push(`Emprendedor: ${empNombreErr}`);
    if (!emprendedorRun.trim()) reasons.push('Falta el RUN del emprendedor');
    else if (rutLimitMessage(emprendedorRun)) reasons.push(`RUN emprendedor: ${rutLimitMessage(emprendedorRun)}`);
    if (phoneMessage(emprendedorTelefono)) reasons.push(`Teléfono emprendedor: ${phoneMessage(emprendedorTelefono)}`);
    if (emailMessage(emprendedorCorreo)) reasons.push(`Correo emprendedor: ${emailMessage(emprendedorCorreo)}`);
    if (!emprendedorDireccion.trim()) reasons.push('Falta la dirección del emprendedor');
    const passErr = passwordMessage(password);
    if (passErr) reasons.push(`Contraseña: ${passErr}`);
    else if (password !== confirmPassword) reasons.push('Las contraseñas no coinciden');
    if (tipoNegocio.length === 0) reasons.push('Elige al menos un tipo de negocio');

    if (reasons.length > 0) {
      const msg = `No se pudo registrar la empresa: ${reasons.join('. ')}`;
      setStatusMessage({ severity: 'error', text: msg });
      notify.error(msg);
      return;
    }

    try {
      await api('/api/empresas', {
        method: 'POST',
        body: JSON.stringify({ ...payload, password }),
      });
    } catch (err) {
      if (err?.status) {
        const msg = err.message || 'No se pudo registrar la empresa';
        setConflict(msg);
        setStatusMessage({ severity: 'error', text: msg });
        notify.error(msg);
        return;
      }
    }
    setConflict('');
    setStatusMessage({ severity: 'success', text: 'Empresa registrada con éxito' });
    notify.success('Empresa registrada con éxito');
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
        name="nombreEmpresa"
        placeholder="Nombre Empresa"
        value={nombreEmpresa}
        onChange={(event) => setNombreEmpresa(sanitizeCompanyName(event.target.value))}
        error={Boolean(submitted && companyNameMessage(nombreEmpresa))}
        helperText={submitted ? companyNameMessage(nombreEmpresa) || undefined : undefined}
        fullWidth
      />
      <TextField
        name="rutEmpresa"
        placeholder="RUT Empresa"
        value={rutEmpresa}
        onChange={(event) => setRutEmpresa(formatRut(event.target.value))}
        error={empty(rutEmpresa) || Boolean(submitted && rutLimitMessage(rutEmpresa))}
        helperText={
          empty(rutEmpresa) ? 'Ingresa el RUT de la empresa' : submitted ? rutLimitMessage(rutEmpresa) || undefined : undefined
        }
        fullWidth
      />
      <TextField
        name="correo"
        type="email"
        placeholder="Correo Empresa"
        value={correo}
        onChange={(event) => setCorreo(event.target.value)}
        error={empty(correo) || Boolean(submitted && emailMessage(correo))}
        helperText={empty(correo) ? 'Ingresa el correo de la empresa' : submitted ? emailMessage(correo) || undefined : undefined}
        fullWidth
        autoComplete="email"
      />
      <TextField
        name="sitioWeb"
        placeholder="Sitio Web"
        value={sitioWeb}
        onChange={(event) => setSitioWeb(event.target.value)}
        error={Boolean(submitted && urlMessage(sitioWeb))}
        helperText={submitted ? urlMessage(sitioWeb) || undefined : undefined}
        fullWidth
      />
      <TextField
        name="direccion"
        placeholder="Dirección Local"
        value={direccion}
        onChange={(event) => setDireccion(sanitizeStreet(event.target.value))}
        error={Boolean(submitted && direccion.trim() && streetMessage(direccion))}
        helperText={submitted && direccion.trim() ? streetMessage(direccion) || undefined : undefined}
        fullWidth
      />
      {telefonos.map((value, index) => (
        <Box key={`telefono-${index}`} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', columnGap: 1 }}>
          <TextField
            name={`telefono-${index + 1}`}
            placeholder={`Teléfono ${index + 1}`}
            value={value}
            onChange={(event) =>
              setTelefonos((current) =>
                current.map((item, itemIndex) =>
                  itemIndex === index ? sanitizeDigits(event.target.value, 9) : item,
                ),
              )
            }
            error={empty(value) || Boolean(submitted && phoneMessage(value))}
            helperText={
              empty(value)
                ? 'Ingresa el teléfono de la empresa'
                : submitted
                  ? phoneMessage(value) || undefined
                  : undefined
            }
            inputProps={{ inputMode: 'numeric', maxLength: 9 }}
            fullWidth
          />
          <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
            {index === telefonos.length - 1 ? (
              <IconButton aria-label="Agregar teléfono" onClick={() => setTelefonos((current) => [...current, ''])}>
                <Add />
              </IconButton>
            ) : null}
            {telefonos.length > 1 ? (
              <IconButton
                aria-label={`Eliminar teléfono ${index + 1}`}
                onClick={() => setTelefonos((current) => current.filter((_, itemIndex) => itemIndex !== index))}
              >
                <Delete />
              </IconButton>
            ) : null}
          </Box>
        </Box>
      ))}

      <Typography variant="h6" sx={{ pt: 1, gridColumn: '1 / -1' }}>
        Datos Del Emprendedor
      </Typography>
      <TextField
        name="emprendedorNombre"
        placeholder="Nombre Del Emprendedor"
        value={emprendedorNombre}
        onChange={(event) => setEmprendedorNombre(sanitizeName(event.target.value))}
        error={Boolean(submitted && nameMessage(emprendedorNombre, 'nombre del emprendedor'))}
        helperText={submitted ? nameMessage(emprendedorNombre, 'nombre del emprendedor') || undefined : undefined}
        fullWidth
      />
      <TextField
        name="emprendedorRun"
        placeholder="RUN Del Emprendedor"
        value={emprendedorRun}
        onChange={(event) => setEmprendedorRun(formatRut(event.target.value))}
        error={empty(emprendedorRun) || Boolean(submitted && rutLimitMessage(emprendedorRun))}
        helperText={
          empty(emprendedorRun)
            ? 'Ingresa el RUN del emprendedor'
            : submitted
              ? rutLimitMessage(emprendedorRun) || undefined
              : undefined
        }
        fullWidth
      />
      <TextField
        name="emprendedorTelefono"
        placeholder="Teléfono Del Emprendedor"
        value={emprendedorTelefono}
        onChange={(event) => setEmprendedorTelefono(sanitizeDigits(event.target.value, 9))}
        error={empty(emprendedorTelefono) || Boolean(submitted && phoneMessage(emprendedorTelefono))}
        helperText={
          empty(emprendedorTelefono)
            ? 'Ingresa el teléfono del emprendedor'
            : submitted
              ? phoneMessage(emprendedorTelefono) || undefined
              : undefined
        }
        inputProps={{ inputMode: 'numeric', maxLength: 9 }}
        fullWidth
      />
      <TextField
        name="emprendedorCorreo"
        type="email"
        placeholder="Correo Del Emprendedor"
        value={emprendedorCorreo}
        onChange={(event) => setEmprendedorCorreo(event.target.value)}
        error={empty(emprendedorCorreo) || Boolean(submitted && emailMessage(emprendedorCorreo))}
        helperText={
          empty(emprendedorCorreo)
            ? 'Ingresa el correo del emprendedor'
            : submitted
              ? emailMessage(emprendedorCorreo) || undefined
              : undefined
        }
        fullWidth
      />
      <TextField
        name="emprendedorDireccion"
        placeholder="Dirección Del Emprendedor"
        value={emprendedorDireccion}
        onChange={(event) => setEmprendedorDireccion(sanitizeStreet(event.target.value))}
        error={empty(emprendedorDireccion)}
        helperText={empty(emprendedorDireccion) ? 'Ingresa la dirección del emprendedor' : undefined}
        fullWidth
      />

      <TextField
        name="password"
        placeholder="Contraseña"
        type={showPassword ? 'text' : 'password'}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={Boolean(submitted && passwordMessage(password))}
        helperText={submitted ? passwordMessage(password) || undefined : undefined}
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
        error={confirmEmpty || mismatch}
        helperText={
          confirmEmpty ? 'Confirma tu contraseña' : mismatch ? 'Las contraseñas no coinciden' : undefined
        }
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

      <FormControl error={missingType} sx={{ alignItems: 'flex-start', gridColumn: '1 / -1' }}>
        <Typography id="tipo-negocio-label" variant="h5">
          Tipo De Negocio
        </Typography>
        <FormGroup row aria-labelledby="tipo-negocio-label">
          <FormControlLabel
            control={
              <Checkbox
                checked={tipos.productos}
                onChange={(event) =>
                  setTipos((current) => ({ ...current, productos: event.target.checked }))
                }
              />
            }
            label="Productos"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={tipos.servicios}
                onChange={(event) =>
                  setTipos((current) => ({ ...current, servicios: event.target.checked }))
                }
              />
            }
            label="Servicios"
          />
        </FormGroup>
        {missingType ? <FormHelperText>Elige al menos un tipo de negocio</FormHelperText> : null}
      </FormControl>

      {statusMessage ? (
        <Alert severity={statusMessage.severity} sx={{ gridColumn: '1 / -1' }}>
          {statusMessage.text}
        </Alert>
      ) : null}
      {conflict && !statusMessage ? (
        <Typography color="error" align="center" sx={{ gridColumn: '1 / -1' }}>
          {conflict}
        </Typography>
      ) : null}

      <Button
        type="submit"
        variant="contained"
        sx={{ width: 280, justifySelf: 'center', gridColumn: '1 / -1' }}
      >
        Registrarse
      </Button>
    </Box>
  );
}
