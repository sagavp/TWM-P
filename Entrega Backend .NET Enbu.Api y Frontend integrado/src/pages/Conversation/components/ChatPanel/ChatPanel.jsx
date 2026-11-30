import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import AttachFile from '@mui/icons-material/AttachFile';
import Close from '@mui/icons-material/Close';
import Person from '@mui/icons-material/Person';
import Send from '@mui/icons-material/Send';
import SentimentSatisfiedAlt from '@mui/icons-material/SentimentSatisfiedAlt';

const emojis = ['😀', '👍', '❤️', '🙏'];

export default function ChatPanel({
  messages,
  draft,
  attachment,
  ended,
  error,
  emojiOpen,
  onDraftChange,
  onSend,
  onClose,
  onEnd,
  onAttach,
  onToggleEmoji,
  onPickEmoji,
}) {
  return (
    <Box
      sx={{
        width: { xs: '100%', sm: 540 },
        minHeight: 460,
        mx: 'auto',
        mt: { xs: 3, md: 7 },
        bgcolor: '#E4E4E4',
        borderRadius: '18px',
        p: 2,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Person sx={{ fontSize: 32 }} />
        <Typography sx={{ fontWeight: 600, fontSize: '1.15rem' }}>Vendedor</Typography>
        <IconButton aria-label="Cerrar Conversación" onClick={onClose} sx={{ ml: 'auto', color: 'text.primary' }}>
          <Close />
        </IconButton>
      </Box>

      <Box
        aria-label="Mensajes"
        sx={{ flex: 1, minHeight: 240, display: 'flex', flexDirection: 'column', gap: 1, overflow: 'auto', py: 1 }}
      >
        {messages.map((message) => (
          <Box
            key={message.id}
            sx={{
              alignSelf: 'flex-end',
              maxWidth: '80%',
              bgcolor: '#FFFFFF',
              borderRadius: '14px',
              px: 1.5,
              py: 1,
            }}
          >
            {message.texto ? <Typography>{message.texto}</Typography> : null}
            {message.archivo ? <Typography variant="body2">{`Archivo: ${message.archivo}`}</Typography> : null}
          </Box>
        ))}
        {ended ? <Typography sx={{ mt: 'auto', textAlign: 'center' }}>Conversación Terminada</Typography> : null}
      </Box>

      <Button
        onClick={onEnd}
        disabled={ended}
        sx={{
          alignSelf: 'flex-end',
          minHeight: 34,
          px: 2,
          mb: 1.5,
          bgcolor: '#111111',
          color: '#FFFFFF',
          fontSize: '0.9rem',
          '&:hover': { bgcolor: '#000000' },
        }}
      >
        Terminar Conversación
      </Button>

      {emojiOpen ? (
        <Box sx={{ display: 'flex', gap: 0.5, mb: 1 }}>
          {emojis.map((emoji) => (
            <Button key={emoji} aria-label={`Emoji ${emoji}`} onClick={() => onPickEmoji(emoji)} sx={{ minHeight: 36, minWidth: 36 }}>
              {emoji}
            </Button>
          ))}
        </Box>
      ) : null}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            minHeight: 46,
            px: 1.5,
            border: '1px solid',
            borderColor: 'primary.main',
            borderRadius: '14px',
            bgcolor: '#FFF1F1',
          }}
        >
          <InputBase
            value={draft}
            disabled={ended}
            placeholder="Texto....."
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onSend();
            }}
            inputProps={{ 'aria-label': 'Mensaje' }}
            sx={{
              flex: 1,
              fontFamily: 'inherit',
              '& input::placeholder': { color: '#666666', opacity: 1 },
            }}
          />
          <IconButton aria-label="Adjuntar Archivo" component="label" disabled={ended} sx={{ color: 'text.primary' }}>
            <AttachFile />
            <input
              hidden
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onAttach(file.name);
                event.target.value = '';
              }}
            />
          </IconButton>
          <IconButton
            aria-label="Insertar Emoji"
            onClick={onToggleEmoji}
            disabled={ended}
            sx={{ color: 'text.primary' }}
          >
            <SentimentSatisfiedAlt />
          </IconButton>
        </Box>
        <IconButton aria-label="Enviar Mensaje" onClick={onSend} disabled={ended} sx={{ color: 'primary.main' }}>
          <Send />
        </IconButton>
      </Box>
      {attachment ? <Typography variant="body2" sx={{ mt: 0.5 }}>{`Archivo: ${attachment}`}</Typography> : null}
      {error ? (
        <Typography color="error" variant="body2" sx={{ mt: 0.5 }}>
          {error}
        </Typography>
      ) : null}
    </Box>
  );
}
