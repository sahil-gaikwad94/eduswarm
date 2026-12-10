/** Popover menu with the full keyboard contract (item 14, Sheet's pattern):
 *  trigger advertises aria-haspopup/aria-expanded, opening focuses the first
 *  item, ArrowUp/ArrowDown cycle, Escape closes + returns focus, Tab closes.
 *  Universe/avatar/space switchers inherit all of it via <Menu>. */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { cx } from '../lib/format';
import { Pop } from '../motion/primitives';

type MenuContextValue = { close: (returnFocus?: boolean) => void };
const MenuContext = createContext<MenuContextValue>({ close: () => {} });
export const useMenu = () => useContext(MenuContext);

export function Menu({
  trigger, children, align = 'right', className,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  const focusTrigger = useCallback(() => {
    const node = triggerRef.current || ref.current?.querySelector<HTMLElement>('[aria-haspopup]');
    node?.focus({ preventScroll: true });
  }, []);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) focusTrigger();
  }, [focusTrigger]);

  const menuItems = useCallback(() => (
    ref.current
      ? Array.from(ref.current.querySelectorAll<HTMLElement>('.menu-panel [data-menu-item]:not([disabled])'))
      : []
  ), []);

  // Open -> focus first item (Sheet pattern).
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => { menuItems()[0]?.focus({ preventScroll: true }); }, 30);
    return () => window.clearTimeout(timer);
  }, [open, menuItems]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      const items = menuItems();
      const activeIndex = items.indexOf(document.activeElement as HTMLElement);
      // Arrow/Home/End belong to menu items only ([data-menu-item]). Inside a
      // radiogroup (e.g. the theme Segmented) the radiogroup handles them.
      const navKey = event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End';
      if (navKey) {
        const target = event.target as HTMLElement | null;
        if (target?.closest?.('[role="radiogroup"]')) return;
        if (!target?.closest?.('[data-menu-item]') && activeIndex < 0) return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        focusTrigger();
      } else if (event.key === 'Tab') {
        // Tab closes the menu (focus moves on naturally; no trap needed).
        setOpen(false);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        const next = event.key === 'ArrowDown'
          ? items[(activeIndex + 1) % items.length]
          : items[(activeIndex - 1 + items.length) % items.length];
        next?.focus({ preventScroll: true });
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus({ preventScroll: true });
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, menuItems, focusTrigger]);

  const triggerNode = trigger({ open, toggle });
  const enhancedTrigger = React.isValidElement(triggerNode)
    ? React.cloneElement(triggerNode as React.ReactElement<any>, {
        'aria-haspopup': (triggerNode.props as any)['aria-haspopup'] || 'menu',
        'aria-expanded': open,
        ref: (node: HTMLElement | null) => { triggerRef.current = node; },
      })
    : triggerNode;

  return (
    <div className={cx('menu', className)} ref={ref}>
      {enhancedTrigger}
      <Pop open={open} className={cx('menu-panel', align === 'left' && 'left')}>
        <MenuContext.Provider value={{ close }}>{children}</MenuContext.Provider>
      </Pop>
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger, className }: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  className?: string;
}) {
  const { close } = useMenu();
  return (
    <button
      type="button"
      data-menu-item=""
      className={cx('menu-item', danger && 'danger', className)}
      onClick={() => { close(true); onClick?.(); }}
    >
      {icon}
      {children}
    </button>
  );
}
