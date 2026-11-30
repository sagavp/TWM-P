import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

export const NotificationContext = createContext(null);

const silent = {
  notify: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
  warning: () => {},
};

export function NotificationProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const current = queue[0] || null;

  const notify = useCallback((message, severity = 'info') => {
    if (!message) return;
    setQueue((list) => [...list, { id: `${Date.now()}-${Math.random()}`, message, severity }]);
  }, []);

  const value = useMemo(
    () => ({
      notify,
      success: (message) => notify(message, 'success'),
      error: (message) => notify(message, 'error'),
      info: (message) => notify(message, 'info'),
      warning: (message) => notify(message, 'warning'),
    }),
    [notify],
  );

  function close(_event, reason) {
    if (reason === 'clickaway') return;
    setQueue((list) => list.slice(1));
  }

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <Snackbar
        key={current?.id}
        open={Boolean(current)}
        autoHideDuration={4000}
        onClose={close}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        {current ? (
          <Alert onClose={close} severity={current.severity} variant="filled" sx={{ width: '100%' }}>
            {current.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </NotificationContext.Provider>
  );
}

// Si no hay proveedor (por ejemplo en tests aislados) las notificaciones se ignoran.
export function useNotify() {
  return useContext(NotificationContext) || silent;
}
