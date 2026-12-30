import { useCallback, useEffect, useRef } from 'react';
import { useLenisScroll } from './useLenisScroll';

/**
 * Reference-counted body scroll lock for admin modals.
 *
 * When the first modal opens:
 *   - Saves the previous <html>/<body> overflow values and the current scroll position.
 *   - Suspends Lenis smooth-scroll (lenis.stop()) so its wheel handler cannot keep
 *     animating the background. overflow:hidden alone does NOT stop Lenis.
 *   - Sets overflow: hidden on <html> and <body> so the background page cannot move.
 *
 * When the last modal closes:
 *   - Restores the previous overflow values.
 *   - Restores the exact scroll position (window.scrollTo), so the background page
 *     is exactly where the user left it.
 *   - Resumes Lenis (lenis.start()) so smooth scrolling works again.
 *
 * Modal content scrolls natively because its scroll container carries the real
 * `data-lenis-prevent` attribute, which Lenis checks before its isStopped guard,
 * so wheel/touch over the modal is never swallowed while Lenis is suspended.
 *
 * A global Escape keydown listener (active only while a modal is open) invokes
 * onEscape so consumers can close all open modals with the keyboard.
 *
 * On unmount the lock is force-released so the body is never left permanently
 * locked (e.g. navigating away with a modal still open).
 *
 * @param {Object} options
 * @param {Function} [options.onEscape] - Called when Escape is pressed with a modal open.
 * @returns {{ lock: Function, unlock: Function, forceUnlock: Function, isLocked: boolean }}
 */
export function useScrollLock({ onEscape } = {}) {
  const count = useRef(0);
  const savedHtmlOverflow = useRef('');
  const savedHtmlPaddingRight = useRef('');
  const savedScrollY = useRef(0);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const lenisRef = useLenisScroll();

  const stopLenis = useCallback(() => {
    const lenis = lenisRef?.current;
    if (lenis && typeof lenis.stop === 'function') lenis.stop();
  }, [lenisRef]);

  const startLenis = useCallback(() => {
    const lenis = lenisRef?.current;
    if (lenis && typeof lenis.start === 'function') lenis.start();
  }, [lenisRef]);

  const lock = useCallback(() => {
    count.current += 1;
    if (count.current === 1) {
      const html = document.documentElement;
      const scrollbarWidth =
        typeof window !== 'undefined'
          ? Math.max(0, window.innerWidth - html.clientWidth)
          : 0;
      savedHtmlOverflow.current = html.style.overflow;
      savedHtmlPaddingRight.current = html.style.paddingRight;
      savedScrollY.current = typeof window.scrollY === 'number' ? window.scrollY : 0;
      stopLenis();
      // Lock only <html> (never <body>): setting overflow:hidden on <body> turns
      // body into a new scroll container and detaches position:sticky ancestors
      // while resetting scroll geometry. Compensating paddingRight prevents the
      // layout from jumping horizontally when the scrollbar disappears.
      html.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        const currentPadding = parseFloat(window.getComputedStyle(html).paddingRight) || 0;
        html.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
      }
    }
  }, [stopLenis]);

  const restoreScroll = useCallback(() => {
    const html = document.documentElement;
    html.style.overflow = savedHtmlOverflow.current;
    html.style.paddingRight = savedHtmlPaddingRight.current;
    savedHtmlOverflow.current = '';
    savedHtmlPaddingRight.current = '';
    const y = savedScrollY.current;
    try {
      window.scrollTo(0, y);
    } catch {
      /* ignore scroll restoration error in test / jsdom */
    }
    startLenis();
  }, [startLenis]);

  const unlock = useCallback(() => {
    if (count.current <= 0) return;
    count.current -= 1;
    if (count.current === 0) {
      restoreScroll();
    }
  }, [restoreScroll]);

  const forceUnlock = useCallback(() => {
    if (count.current <= 0) return;
    count.current = 0;
    restoreScroll();
  }, [restoreScroll]);

  useEffect(() => {
    const onKeydown = (event) => {
      if (
        event.key === 'Escape' &&
        count.current > 0 &&
        typeof onEscapeRef.current === 'function'
      ) {
        onEscapeRef.current();
      }
    };
    document.addEventListener('keydown', onKeydown, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKeydown);
      forceUnlock();
    };
  }, [forceUnlock]);

  return { lock, unlock, forceUnlock, isLocked: count.current > 0 };
}

export default useScrollLock;
