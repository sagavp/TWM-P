import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Star from '@mui/icons-material/Star';
import StarBorder from '@mui/icons-material/StarBorder';

const stars = [1, 2, 3, 4, 5];

export default function StarRating({ value, onChange }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
      {stars.map((star) => {
        const selected = value >= star;
        return (
          <IconButton
            key={star}
            aria-label={star === 1 ? '1 Estrella' : `${star} Estrellas`}
            aria-pressed={selected}
            onClick={() => onChange(star)}
            sx={{ color: 'text.primary' }}
          >
            {selected ? <Star sx={{ fontSize: 36 }} /> : <StarBorder sx={{ fontSize: 36 }} />}
          </IconButton>
        );
      })}
    </Box>
  );
}
