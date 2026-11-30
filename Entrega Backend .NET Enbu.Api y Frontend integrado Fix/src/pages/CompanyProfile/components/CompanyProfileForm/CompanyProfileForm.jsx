import { useEffect, useState } from 'react';
import Add from '@mui/icons-material/Add';
import Delete from '@mui/icons-material/Delete';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useNotify } from '../../../../context/Notification/Notification';
import { api } from '../../../../services/api/api';
import { formatRut, rutLimitMessage } from '../../../../utils/rut/rut';
import {
  companyNameMessage,
  emailMessage,
  phoneMessage,
  sanitizeCompanyName,
  sanitizeDigits,
  sanitizeStreet,
  streetMessage,
  urlMessage,
} from '../../../../utils/validators/validators';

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

export default function CompanyProfileForm() {
  const [nombreEmpresa, setNombreEmpresa] = useState('');
  const [rutEmpresa, setRutEmpresa] = useState('');
  const [correo, setCorreo] = useState('');
  const [sitioWeb, setSitioWeb] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefonos, setTelefonos] = useState(['', '']);
  const [tipos, setTipos] = useState({ productos: false, servicios: false });
  const [submitted, setSubmitted] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const notify = useNotify();

  const tipoNegocio = ['productos', 'servicios'].filter((tipo) => tipos[tipo]);
  const missingType = submitted && tipoNegocio.length === 0;
  const duplicatedPhones = duplicateIndexes(telefonos);

  useEffect(() => {
    api('/api/empresas/me')
      .then((emp) => {
        if (!emp) return;
        setNombreEmpresa(emp.nombreEmpresa || '');
        setRutEmpresa(emp.rutEmpresa || '');
        setCorreo(emp.correo || '');
        setSitioWeb(emp.sitioWeb || '');
        setDireccion(emp.direccion || '');
        if (Array.isArray(emp.telefonos) && emp.telefonos.length) setTelefonos(emp.telefonos);
        if (Array.isArray(emp.tipoNegocio)) {
          setTipos({
            productos: emp.tipoNegocio.includes('productos'),
            servicios: emp.tipoNegocio.includes('servicios'),
          });
        }
      })
      .catch(() => {});
  }, []);

  function empty(value) {
    return submitted && value.trim() === '';
  }

  function updatePhone(index, value) {
    const next = [...telefonos];
    next[index] = sanitizeDigits(value, 9);
    setTelefonos(next);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      nombreEmpresa: nombreEmpresa.trim(),
      rutEmpresa: rutEmpresa.trim(),
      correo: correo.trim(),
      sitioWeb: sitioWeb.trim(),
      direccion: direccion.trim(),
      telefonos: telefonos.map((telefono) => telefono.trim()),
      tipoNegocio,
    };
    console.log(payload);
    setSubmitted(true);
    const reasons = [];
    if (companyNameMessage(payload.nombreEmpresa)) reasons.push(companyNameMessage(payload.nombreEmpresa));
    if (!payload.rutEmpresa) reasons.push('Ingresa el RUT de la empresa');
    else if (rutLimitMessage(payload.rutEmpresa)) reasons.push(rutLimitMessage(payload.rutEmpresa));
    if (emailMessage(payload.correo)) reasons.push(emailMessage(payload.correo));
    if (urlMessage(payload.sitioWeb)) reasons.push(urlMessage(payload.sitioWeb));
    if (payload.direccion && streetMessage(payload.direccion)) reasons.push(streetMessage(payload.direccion));
    if (payload.telefonos.some((item) => !item || Boolean(phoneMessage(item)))) {
      reasons.push('Ingresa teléfonos válidos de 9 dígitos');
    }
    if (duplicatedPhones.size > 0) reasons.push('Hay teléfonos duplicados');
    if (tipoNegocio.length === 0) reasons.push('Elige al menos un tipo de negocio');

    if (reasons.length > 0) {
      const msg = `Revisa los campos de la empresa: ${reasons.join('. ')}`;
      setStatusMessage({ severity: 'error', text: msg });
      notify.error(msg);
      return;
    }
    api('/api/empresas/me', { method: 'PUT', body: JSON.stringify(payload) }).catch(() => {});
    setStatusMessage({ severity: 'success', text: 'Perfil de empresa actualizado con éxito' });
    notify.success('Perfil de empresa actualizado con éxito');
  }

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      spacing={2.5}
      sx={{ width: '100%', maxWidth: 592, mx: 'auto' }}
    >
      <TextField
        name="nombreEmpresa"
        placeholder="Nombre Empresa"
        value={nombreEmpresa}
        onChange={(event) => setNombreEmpresa(sanitizeCompanyName(event.target.value))}
        error={Boolean(submitted && companyNameMessage(nombreEmpresa))}
        helperText={submitted ? companyNameMessage(nombreEmpresa) || undefined : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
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
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="correo"
        type="email"
        placeholder="Correo Empresa"
        value={correo}
        onChange={(event) => setCorreo(event.target.value)}
        error={Boolean(submitted && emailMessage(correo))}
        helperText={submitted ? emailMessage(correo) || undefined : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="sitioWeb"
        placeholder="Sitio Web"
        value={sitioWeb}
        onChange={(event) => setSitioWeb(event.target.value)}
        error={Boolean(submitted && urlMessage(sitioWeb))}
        helperText={submitted ? urlMessage(sitioWeb) || undefined : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />
      <TextField
        name="direccion"
        placeholder="Dirección Local"
        value={direccion}
        onChange={(event) => setDireccion(sanitizeStreet(event.target.value))}
        error={Boolean(submitted && direccion.trim() && streetMessage(direccion))}
        helperText={submitted && direccion.trim() ? streetMessage(direccion) || undefined : undefined}
        fullWidth
        sx={{ maxWidth: 480 }}
      />

      {telefonos.map((value, index) => {
        const isLast = index === telefonos.length - 1;
        const canRemove = telefonos.length > 1;
        const duplicated = duplicatedPhones.has(index);
        const missing = empty(value);
        let helperText;
        if (missing) helperText = `Ingresa teléfono ${index + 1}`;
        else if (duplicated) helperText = 'Este teléfono ya está ingresado';

        return (
          <Box
            key={`telefono-${index}`}
            sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', columnGap: 1 }}
          >
            <TextField
              name={`telefono-${index + 1}`}
              placeholder={`Teléfono ${index + 1}`}
              value={value}
              onChange={(event) => updatePhone(index, event.target.value)}
              error={missing || duplicated}
              helperText={helperText}
              inputProps={{ inputMode: 'numeric', maxLength: 9 }}
              fullWidth
            />
            <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
              {isLast ? (
                <IconButton
                  aria-label="Agregar teléfono"
                  onClick={() => setTelefonos([...telefonos, ''])}
                  sx={{ ...actionButtonSx, borderRadius: '50%' }}
                >
                  <Add />
                </IconButton>
              ) : null}
              {canRemove ? (
                <IconButton
                  aria-label={`Eliminar teléfono ${index + 1}`}
                  onClick={() => setTelefonos(telefonos.filter((_, itemIndex) => itemIndex !== index))}
                  sx={{ ...actionButtonSx, borderRadius: 1 }}
                >
                  <Delete />
                </IconButton>
              ) : null}
            </Stack>
          </Box>
        );
      })}

      <FormControl error={missingType} sx={{ alignItems: 'flex-start', maxWidth: 480 }}>
        <Typography id="tipo-negocio-empresa-label" variant="h5">
          Tipo De Negocio
        </Typography>
        <FormGroup row aria-labelledby="tipo-negocio-empresa-label">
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
