/** Popover menu with outside-click and Escape handling. */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { cx } from '../lib/format';
import { Pop } from '../motion/primitives';

type MenuContextValue = { close: () => void };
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
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={cx('menu', className)} ref={ref}>
      {trigger({ open, toggle })}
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
      className={cx('menu-item', danger && 'danger', className)}
      onClick={() => { close(); onClick?.(); }}
    >
      {icon}
      {children}
    </button>
  );
}
