import React, { createContext, useContext, useState, useCallback } from 'react';

export type ToastMsg = { id: number; text: string };

const ToastCtx = createContext<(text: string) => void>(() => {});

export function useToast() { return useContext(ToastCtx); }

export function ToastHost() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const show = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, text }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      <div className="toast-wrap">
        {toasts.map(t => (
          <div className="toast" key={t.id}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
