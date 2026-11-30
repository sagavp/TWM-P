import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import Favorite from '@mui/icons-material/Favorite';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import Remove from '@mui/icons-material/Remove';
import { lineTotal } from '../../../../context/Cart/Cart';
import { formatCartPrice } from '../../formatCartPrice/formatCartPrice';

const cardSx = {
  bgcolor: '#E8E8E8',
  borderRadius: '24px',
  px: { xs: 2, md: 3 },
  py: 2,
};

export default function CartLine({ line, favorite, onQuantity, onColor, onRemove, onToggleFavorite }) {
  return (
    <Box sx={cardSx}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'flex-start' }}>
        <Box sx={{ display: 'flex', gap: 2, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            {line.image ? (
              <Box
                component="img"
                src={line.image}
                alt=""
                sx={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 2, bgcolor: '#f7f7f7' }}
              />
            ) : (
              <ImageOutlined sx={{ fontSize: 72 }} />
            )}
            {line.colors?.length ? (
              <TextField
                select
                value={line.color}
                onChange={(event) => onColor(line.id, event.target.value)}
                SelectProps={{ native: true }}
                inputProps={{ 'aria-label': `Color De ${line.name}` }}
                sx={{
                  mt: 1.5,
                  minWidth: 148,
                  '& .MuiOutlinedInput-root': {
                    minHeight: 40,
                    borderRadius: 999,
                    bgcolor: '#FFFFFF',
                  },
                  '& .MuiOutlinedInput-input': { py: 0.75 },
                }}
              >
                {line.colors.map((option) => (
                  <option key={option.label} value={option.label}>
                    {`Color ${option.label}`}
                  </option>
                ))}
              </TextField>
            ) : null}
          </Box>
          <Box sx={{ pt: 2 }}>
            <Typography>{line.name}</Typography>
            {line.talla ? <Typography>{`Talla ${line.talla}`}</Typography> : null}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { xs: 2, md: 4 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                minWidth: 116,
                border: '1px solid #222',
                borderRadius: 999,
                px: 0.25,
              }}
            >
              <IconButton
                aria-label={`Disminuir Cantidad De ${line.name}`}
                onClick={() => onQuantity(line.id, line.quantity - 1)}
                disabled={line.quantity <= 1}
                size="small"
                sx={{ color: 'text.primary' }}
              >
                <Remove fontSize="small" />
              </IconButton>
              <Typography sx={{ minWidth: 16, textAlign: 'center' }}>{line.quantity}</Typography>
              <IconButton
                aria-label={`Aumentar Cantidad De ${line.name}`}
                onClick={() => onQuantity(line.id, line.quantity + 1)}
                size="small"
                sx={{ color: 'text.primary' }}
              >
                <Add fontSize="small" />
              </IconButton>
            </Box>
            <Box>
              <IconButton
                aria-label={`Quitar ${line.name} Del Carro`}
                onClick={() => onRemove(line.id)}
                sx={{ color: 'text.primary' }}
              >
                <DeleteOutline />
              </IconButton>
              <IconButton
                aria-label={
                  favorite ? `Quitar ${line.name} De Favoritos` : `Agregar ${line.name} A Favoritos`
                }
                onClick={() => onToggleFavorite(line)}
                sx={{ color: favorite ? 'primary.main' : 'text.primary' }}
              >
                {favorite ? <Favorite /> : <FavoriteBorder />}
              </IconButton>
            </Box>
          </Box>
          <Typography sx={{ pt: 1, minWidth: 88, textAlign: 'right' }}>{formatCartPrice(lineTotal(line))}</Typography>
        </Box>
      </Box>
    </Box>
  );
}
