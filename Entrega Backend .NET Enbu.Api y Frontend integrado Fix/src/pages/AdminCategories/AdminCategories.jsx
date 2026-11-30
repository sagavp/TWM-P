import { useEffect, useMemo, useState } from 'react';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import Edit from '@mui/icons-material/Edit';
import SubdirectoryArrowRight from '@mui/icons-material/SubdirectoryArrowRight';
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
import { ROOT_IDS, useCategories } from '../../context/Categories/Categories';
import { useNotify } from '../../context/Notification/Notification';
import { api } from '../../services/api/api';
import { flattenTree } from '../../utils/categoryTree/categoryTree';
import { products } from '../Catalog/data/products';
import { listings } from '../Management/data/listings';
import CategoryDialog from './components/CategoryDialog/CategoryDialog';

function buildProductCountMap() {
  const counts = new Map();
  const seen = new Set();
  for (const item of products) {
    seen.add(item.name.toLowerCase());
    counts.set(item.categoryId, (counts.get(item.categoryId) || 0) + 1);
  }
  for (const item of listings) {
    if (seen.has(item.nombre.toLowerCase())) continue;
    counts.set(item.categoriaId, (counts.get(item.categoriaId) || 0) + 1);
  }
  return counts;
}

const productCounts = buildProductCountMap();

export default function AdminCategories() {
  const { tree, addCategory, updateCategory, removeCategory } = useCategories();
  const notify = useNotify();
  const [query, setQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [defaultParentId, setDefaultParentId] = useState('productos');
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    api('/api/categorias')
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        for (const row of rows) {
          if (!row?.nombre) continue;
          const exists = flattenTree(tree).find(
            (n) => n.label.toLowerCase() === String(row.nombre).toLowerCase(),
          );
          if (exists && !exists.dbId) {
            updateCategory(exists.id, { ...exists, dbId: row.id });
          } else if (!exists) {
            addCategory({
              label: row.nombre,
              descripcion: row.descripcion || '',
              parentId: 'productos',
              activa: row.activa ?? true,
              dbId: row.id,
            });
          }
        }
      })
      .catch(() => {});
  }, []);

  const flat = useMemo(() => flattenTree(tree), [tree]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return flat;
    return flat.filter(
      (item) =>
        item.label.toLowerCase().includes(text) ||
        item.path.toLowerCase().includes(text) ||
        String(item.descripcion || '').toLowerCase().includes(text),
    );
  }, [flat, query]);

  function handleSave(payload, isEditing) {
    if (isEditing) {
      if (draft?.dbId) {
        api(`/api/categorias/${draft.dbId}`, {
          method: 'PUT',
          body: JSON.stringify({
            nombre: payload.label,
            descripcion: payload.descripcion,
            activa: payload.activa,
          }),
        }).catch(() => {});
      }
      const result = updateCategory(payload.id, payload);
      if (result.error) {
        notify.error(result.error);
        return;
      }
      notify.success('Categoría actualizada con éxito');
    } else {
      const result = addCategory(payload);
      if (result.error) {
        notify.error(result.error);
        return;
      }
      api('/api/categorias', {
        method: 'POST',
        body: JSON.stringify({
          nombre: payload.label,
          descripcion: payload.descripcion,
          activa: payload.activa,
        }),
      })
        .then((created) => {
          if (created?.id && result.node?.id) {
            updateCategory(result.node.id, { ...payload, dbId: created.id });
          }
        })
        .catch(() => {});
      notify.success('Categoría creada con éxito');
    }
    setDialogOpen(false);
    setDraft(null);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const itemCount = productCounts.get(pendingDelete.id) || 0;
    if (itemCount > 0) {
      notify.error('No puedes eliminar una categoría que tiene productos o servicios asociados');
      setPendingDelete(null);
      return;
    }
    console.log({ tipo: 'eliminar_categoria', id: pendingDelete.id, label: pendingDelete.label });
    if (pendingDelete.dbId) {
      api(`/api/categorias/${pendingDelete.dbId}`, { method: 'DELETE' }).catch(() => {});
    }
    const result = removeCategory(pendingDelete.id);
    if (result.error) {
      notify.error(result.error);
      setPendingDelete(null);
      return;
    }
    notify.success('Categoría eliminada con éxito');
    setPendingDelete(null);
  }

  return (
    <AdminLayout
      title="Gestión De Categorías"
      actions={
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setDraft(null);
            setDefaultParentId('productos');
            setDialogOpen(true);
          }}
        >
          Nueva Categoría
        </Button>
      }
    >
      <Box sx={{ mb: 2 }}>
        <TextField
          placeholder="Buscar categoría o ruta"
          inputProps={{ 'aria-label': 'Buscar categorías' }}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          size="small"
          sx={{ width: { xs: '100%', sm: 360 }, bgcolor: 'background.paper' }}
        />
      </Box>

      <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, overflow: 'hidden', boxShadow: 1 }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'primary.main' }}>
              {['Nombre', 'Ruta Jerárquica', 'Descripción', 'Subcategorías', 'Productos', 'Estado', 'Acciones'].map(
                (header) => (
                  <TableCell key={header} sx={{ fontWeight: 700, color: 'primary.contrastText' }}>
                    {header}
                  </TableCell>
                ),
              )}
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
              visible.map((item) => {
                const isRoot = ROOT_IDS.includes(item.id);
                const count = productCounts.get(item.id) || 0;
                return (
                  <TableRow key={item.id}>
                    <TableCell sx={{ pl: 2 + item.depth * 2.5, fontWeight: isRoot ? 700 : 500 }}>
                      {item.depth > 0 ? (
                        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                          <SubdirectoryArrowRight fontSize="small" color="action" />
                          {item.label}
                        </Box>
                      ) : (
                        item.label
                      )}
                    </TableCell>
                    <TableCell>{item.path}</TableCell>
                    <TableCell>{item.descripcion || '—'}</TableCell>
                    <TableCell>{item.childCount}</TableCell>
                    <TableCell>{count}</TableCell>
                    <TableCell>
                      <Chip
                        label={item.activa === false ? 'Inactiva' : 'Activa'}
                        color={item.activa === false ? 'default' : 'success'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <IconButton
                        aria-label={`Agregar subcategoría en ${item.label}`}
                        onClick={() => {
                          setDraft(null);
                          setDefaultParentId(item.id);
                          setDialogOpen(true);
                        }}
                      >
                        <Add />
                      </IconButton>
                      <IconButton
                        aria-label={`Editar ${item.label}`}
                        onClick={() => {
                          setDraft(item);
                          setDialogOpen(true);
                        }}
                      >
                        <Edit />
                      </IconButton>
                      <IconButton
                        aria-label={`Eliminar ${item.label}`}
                        disabled={isRoot}
                        onClick={() => setPendingDelete(item)}
                      >
                        <DeleteOutline />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Box>

      <CategoryDialog
        open={dialogOpen}
        tree={tree}
        category={draft}
        defaultParentId={defaultParentId}
        onClose={() => {
          setDialogOpen(false);
          setDraft(null);
        }}
        onSave={handleSave}
      />

      <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
        <DialogTitle>Eliminar Categoría</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`¿Eliminar la categoría "${pendingDelete?.label || ''}"?`}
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
