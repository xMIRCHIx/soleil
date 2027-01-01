import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';

export function useInactivityLock(hasPin: boolean, minutes: number) {
  const setAppLocked = useAppStore((s) => s.setAppLocked);
  const appLocked = useAppStore((s) => s.appLocked);

  useEffect(() => {
    if (!hasPin || minutes <= 0 || appLocked) return;
    const ms = minutes * 60 * 1000;
    let timer = window.setTimeout(() => setAppLocked(true), ms);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAppLocked(true), ms);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [hasPin, minutes, appLocked, setAppLocked]);
}
