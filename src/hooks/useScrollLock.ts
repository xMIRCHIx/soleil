import { useEffect } from 'react';

let lockCount = 0;
let savedOverflowBody = '';
let savedOverflowHtml = '';
let savedPaddingRight = '';
let savedOverscroll = '';

/**
 * Reference-counted scroll lock so nested overlays (e.g., Drawer + Modal)
 * cleanly prevent ANY background scrolling without layout shift.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    if (lockCount === 0) {
      const html = document.documentElement;
      const body = document.body;
      savedOverflowBody = body.style.overflow;
      savedOverflowHtml = html.style.overflow;
      savedPaddingRight = body.style.paddingRight;
      savedOverscroll = html.style.overscrollBehavior;

      const scrollbarWidth = window.innerWidth - html.clientWidth;
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        body.style.paddingRight = `${scrollbarWidth}px`;
      }
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        const html = document.documentElement;
        const body = document.body;
        body.style.overflow = savedOverflowBody;
        html.style.overflow = savedOverflowHtml;
        body.style.paddingRight = savedPaddingRight;
        html.style.overscrollBehavior = savedOverscroll;
      }
    };
  }, [active]);
}
