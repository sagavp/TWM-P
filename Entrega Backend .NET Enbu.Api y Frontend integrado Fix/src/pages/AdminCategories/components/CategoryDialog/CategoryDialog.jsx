import { useMemo, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { ROOT_IDS } from '../../../../context/Categories/Categories';
import { collectIds, findNode, flattenTree } from '../../../../utils/categoryTree/categoryTree';

const LABEL_PATTERN = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ,()-]+$/;

function sanitizeCategoryLabel(value) {
  return String(value ?? '')
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ,()-]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 30);
}

function labelError(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Ingresa el nombre de la categoría';
  if (text.length < 2) return 'El nombre debe tener al menos 2 caracteres';
  if (text.length > 30) return 'El nombre admite hasta 30 caracteres';
  if (!LABEL_PATTERN.test(text)) return 'El nombre contiene caracteres no permitidos';
  return '';
}

function CategoryForm({ tree, category, defaultParentId, onClose, onSave }) {
  const isEditing = Boolean(category?.id);
  const isRoot = isEditing && ROOT_IDS.includes(category.id);
  const [label, setLabel] = useState(category?.label || '');
  const [descripcion, setDescripcion] = useState(category?.descripcion || '');
  const [parentId, setParentId] = useState(
    isEditing ? category.parentId || '' : defaultParentId || 'productos',
  );
  const [activa, setActiva] = useState(category?.activa !== false);
  const [submitted, setSubmitted] = useState(false);

  const excluded = useMemo(() => {
    if (!isEditing) return new Set();
    const node = findNode(tree, category.id);
    return new Set(collectIds(node));
  }, [isEditing, tree, category]);

  const parentOptions = useMemo(
    () => flattenTree(tree).filter((item) => !excluded.has(item.id)),
    [tree, excluded],
  );

  const nameErr = submitted ? labelError(label) : '';
  const descErr = submitted && descripcion.trim().length > 50 ? 'La descripción admite hasta 50 caracteres' : '';
  const parentErr = submitted && !isRoot && !parentId ? 'Elige la categoría padre' : '';

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (labelError(label) || descripcion.trim().length > 50 || (!isRoot && !parentId)) return;

    const payload = {
      id: category?.id || null,
      label: label.trim(),
      descripcion: descripcion.trim(),
      parentId: isRoot ? null : parentId || null,
      activa: isRoot ? true : activa,
    };
    console.log({ tipo: isEditing ? 'actualizar_categoria' : 'crear_categoria', ...payload });
    onSave(payload, isEditing);
  }

  return (
    <Stack component="form" onSubmit={handleSubmit} noValidate spacing={2} sx={{ pt: 1 }}>
      <TextField
        label="Nombre De La Categoría"
        value={label}
        onChange={(event) => setLabel(sanitizeCategoryLabel(event.target.value))}
        error={Boolean(nameErr)}
        helperText={nameErr || undefined}
        fullWidth
      />
      <TextField
        label="Descripción"
        value={descripcion}
        onChange={(event) => setDescripcion(event.target.value.slice(0, 50))}
        error={Boolean(descErr)}
        helperText={descErr || undefined}
        fullWidth
      />
      <TextField
        select
        label="Categoría Padre"
        value={parentId}
        disabled={isRoot}
        onChange={(event) => setParentId(event.target.value)}
        error={Boolean(parentErr)}
        helperText={parentErr || undefined}
        SelectProps={{ native: true }}
        InputLabelProps={{ shrink: true }}
        fullWidth
      >
        {isRoot ? <option value="">Categoría Principal</option> : null}
        {parentOptions.map((item) => (
          <option key={item.id} value={item.id}>
            {item.path}
          </option>
        ))}
      </TextField>

      <FormControlLabel
        control={
          <Switch
            checked={isRoot ? true : activa}
            disabled={isRoot}
            onChange={(event) => setActiva(event.target.checked)}
          />
        }
        label={activa ? 'Categoría Activa' : 'Categoría Inactiva'}
      />

      <DialogActions sx={{ px: 0 }}>
        <Button onClick={onClose} sx={{ minHeight: 44 }}>
          Cancelar
        </Button>
        <Button type="submit" variant="contained" sx={{ minHeight: 44 }}>
          Guardar Categoría
        </Button>
      </DialogActions>
    </Stack>
  );
}

export default function CategoryDialog({ open, tree, category, defaultParentId, onClose, onSave }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{category?.id ? 'Editar Categoría' : 'Nueva Categoría'}</DialogTitle>
      <DialogContent>
        {open ? (
          <CategoryForm
            key={category?.id || defaultParentId || 'new'}
            tree={tree}
            category={category}
            defaultParentId={defaultParentId}
            onClose={onClose}
            onSave={onSave}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
