import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

const AlertContext = createContext(null);

const ICONS = {
  success: { Icon: CheckCircle2, color: '#10B981' },
  error: { Icon: XCircle, color: '#EF4444' },
  warning: { Icon: AlertTriangle, color: '#FBBF24' },
  info: { Icon: Info, color: '#00ADB5' },
};

/**
 * Same API as the mobile app's useCustomAlert():
 * showSuccess / showError / showWarning / showInfo / showConfirm / showAlert
 */
export function AlertProvider({ children }) {
  const [alert, setAlert] = useState(null);
  const queue = useRef([]);

  const open = useCallback((config) => {
    setAlert((current) => {
      if (current) {
        queue.current.push(config);
        return current;
      }
      return config;
    });
  }, []);

  const close = useCallback(() => {
    const next = queue.current.shift();
    setAlert(next || null);
  }, []);

  const api = useMemo(() => {
    const make = (type) => (title, message, buttons) =>
      open({
        type,
        title,
        message,
        buttons: buttons?.length ? buttons : [{ text: 'OK', style: 'primary' }],
      });

    return {
      showSuccess: make('success'),
      showError: make('error'),
      showWarning: make('warning'),
      showInfo: make('info'),
      showAlert: ({ title, message, type = 'info', buttons }) =>
        open({
          type,
          title,
          message,
          buttons: buttons?.length ? buttons : [{ text: 'OK', style: 'primary' }],
        }),
      showConfirm: ({
        title,
        message,
        confirmText = 'OK',
        cancelText = 'Cancel',
        type = 'warning',
        onConfirm,
        onCancel,
      }) =>
        open({
          type,
          title,
          message,
          buttons: [
            { text: cancelText, style: 'secondary', onPress: onCancel },
            { text: confirmText, style: 'primary', onPress: onConfirm },
          ],
        }),
    };
  }, [open]);

  const handlePress = async (button) => {
    close();
    try {
      await button.onPress?.();
    } catch (error) {
      console.error('Alert action failed:', error);
    }
  };

  const meta = alert ? ICONS[alert.type] || ICONS.info : null;

  return (
    <AlertContext.Provider value={api}>
      {children}
      {alert ? (
        <div className="gf-overlay gf-overlay-top" role="alertdialog">
          <div className="gf-alert">
            <div className="gf-alert-icon" style={{ color: meta.color }}>
              <meta.Icon size={34} />
            </div>
            <h3>{alert.title}</h3>
            {alert.message ? <p>{alert.message}</p> : null}
            <div className="gf-alert-actions">
              {alert.buttons.map((button, index) => (
                <button
                  key={`${button.text}-${index}`}
                  type="button"
                  autoFocus={index === alert.buttons.length - 1}
                  className={`gf-btn ${
                    button.style === 'secondary' ? 'gf-btn-ghost' : 'gf-btn-primary'
                  }`}
                  onClick={() => handlePress(button)}
                >
                  {button.text}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </AlertContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCustomAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useCustomAlert must be used inside AlertProvider');
  return ctx;
}
