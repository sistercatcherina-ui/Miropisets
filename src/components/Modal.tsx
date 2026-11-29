import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from './Icons';
import { IconButton } from './Button';
import { t } from '../i18n';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Широкое окно (например, карточка поверх доски). */
  wide?: boolean;
  /** Панель у правого края на всю высоту (чат). */
  side?: boolean;
  /** Содержимое само управляет прокруткой (без общих отступов). */
  bare?: boolean;
}

/** Всплывающее окно на основе встроенного <dialog>: закрывается крестиком, Esc и нажатием на фон. */
export function Modal({ open, title, onClose, children, footer, wide, side, bare }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="modal-title"
      className={
        side
          ? 'my-0 ml-auto mr-0 h-dvh max-h-dvh w-[min(30rem,100vw)] border-l border-line bg-surface p-0 text-ink shadow-card'
          : `m-auto ${wide ? 'w-[min(48rem,calc(100vw-1rem))]' : 'w-[min(34rem,calc(100vw-1.5rem))]'} max-h-[calc(100dvh-1rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-card`
      }
    >
      {open && (
        <div className={bare ? 'flex h-full flex-col' : 'flex flex-col gap-4 p-5 sm:p-6'}>
          <div className={`flex items-start justify-between gap-3 ${bare ? 'border-b border-line px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]' : ''}`}>
            <h2 id="modal-title" className="pt-2 text-2xl font-semibold">
              {title}
            </h2>
            <IconButton label={t.common.close} onClick={onClose} className="-mr-2 -mt-1">
              <CloseIcon />
            </IconButton>
          </div>
          {children}
          {footer && <div className="mt-2 flex flex-wrap justify-end gap-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
