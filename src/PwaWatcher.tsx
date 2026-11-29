import { useEffect } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useToast } from './components/Toast';
import { t } from './i18n';

/** Подключает офлайн-режим (PWA) и сообщает, когда приложение готово работать без интернета. */
export function PwaWatcher() {
  const toast = useToast();
  useEffect(() => {
    if (import.meta.env.DEV) return;
    registerSW({
      immediate: true,
      onOfflineReady: () => toast(t.pwa.offlineReady),
    });
  }, [toast]);
  return null;
}
