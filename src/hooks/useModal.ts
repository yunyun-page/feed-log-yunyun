import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  'summary',
  '[contenteditable="true"]',
  'audio[controls]',
  'video[controls]',
].join(',');

/**
 * 紐⑤떖 ?묎렐???? * - body ?ㅽ겕濡???(?ㅽ겕濡ㅻ컮 ??蹂댁젙)
 * - Tab/Shift+Tab ?ъ빱???몃옪
 * - ?대┫ ??泥??ъ빱?? ?ロ옄 ???댁쟾 ?ъ빱??蹂듭썝
 *   (?ъ씤?곕줈 ?レ? 寃쎌슦???ъ빱??留??몄텧 ?щ? 寃곗젙)
 */
export function useModal<T extends HTMLElement = HTMLDivElement>(active = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    // 留덉?留??낅젰???ъ씤?곗??붿? 湲곗뼲 ???ロ옄 ???ъ빱??留??몄텧 ?щ? 寃곗젙
    let lastInputWasPointer = false;
    const markPointer = () => {
      lastInputWasPointer = true;
    };
    const markKeyboard = () => {
      lastInputWasPointer = false;
    };
    document.addEventListener('pointerdown', markPointer, true);
    document.addEventListener('keydown', markKeyboard, true);

    // ?꾨줈洹몃옩???ъ빱?ㅻ뒗 :focus-visible濡?媛꾩＜?섏뼱 留곸씠 ?⑥쓣 ???덈떎.
    // ?ъ씤??議곗옉 以묒뿉???좎떆 留곸쓣 ?꾧퀬, ?ㅼ쓬 blur/???낅젰 ???먮룞 ?댁젣?쒕떎.
    const quietCleanups = new Set<() => void>();
    const focusQuietly = (el: HTMLElement) => {
      const clearRing = () => {
        el.removeAttribute('data-focus-ring');
        el.removeEventListener('blur', clearRing);
        document.removeEventListener('keydown', clearRing, true);
        quietCleanups.delete(clearRing);
      };
      el.setAttribute('data-focus-ring', 'off');
      el.addEventListener('blur', clearRing, { once: true });
      document.addEventListener('keydown', clearRing, true);
      quietCleanups.add(clearRing);
      el.focus({ preventScroll: true });
    };

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const isContained = (el: Element | null): boolean => {
      if (!el || !node) return false;
      return node.contains(el);
    };

    const getFocusable = (): HTMLElement[] => {
      if (!node) return [];
      return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        node?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      // Shift+Tab ???⑤꼸 ?먯껜???⑤꼸 ?몃??먯꽌 ?ъ빱?ㅺ? ?쒖옉?섎㈃ 泥??ъ빱???붿냼濡?媛먯떥湲?
      if (
        event.shiftKey &&
        (document.activeElement === node || !isContained(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === node || !isContained(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    const focusTimer = window.setTimeout(() => {
      // autoFocus ?깆쑝濡??대? 紐⑤떖 ?대????ъ빱?ㅺ? ?덉쑝硫??좎??쒕떎.
      if (node && document.activeElement && node.contains(document.activeElement)) {
        if (document.activeElement !== node) return;
      }
      const items = getFocusable();
      if (items.length > 0) {
        if (lastInputWasPointer) focusQuietly(items[0]);
        else items[0].focus();
      } else if (node) {
        if (lastInputWasPointer) focusQuietly(node);
        else node.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', markPointer, true);
      document.removeEventListener('keydown', markKeyboard, true);
      quietCleanups.forEach((fn) => fn());
      quietCleanups.clear();
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        if (lastInputWasPointer) {
          focusQuietly(previouslyFocused);
        } else {
          previouslyFocused.focus();
        }
      }
    };
  }, [active]);

  return ref;
}


