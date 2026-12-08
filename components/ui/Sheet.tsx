'use client';

import { motion, type PanInfo, useDragControls, useReducedMotion, type Variants } from 'motion/react';
import {
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { shouldDismissSheet } from '@/lib/ui/sheet-gesture';
import { Icon } from './Icon';
import styles from './Sheet.module.css';

interface SheetProps {
  open: boolean;
  onClose(): void;
  title: string;
  description?: string;
  closeLabel: string;
  children: ReactNode;
}

type Phase = 'closed' | 'open' | 'closing';
type Mode = 'side' | 'bottom' | 'fade';

const SIDE_QUERY = '(min-width: 744px)';

function subscribeToSide(onChange: () => void) {
  const query = window.matchMedia(SIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const readSide = () => window.matchMedia(SIDE_QUERY).matches;
const serverSide = () => true;

const variants: Variants = {
  closed: (mode: Mode) => ({
    x: mode === 'side' ? '100%' : 0,
    y: mode === 'bottom' ? '100%' : 0,
    opacity: mode === 'fade' ? 0 : 1,
  }),
  open: { x: 0, y: 0, opacity: 1 },
};

// No bounce (DESIGN.md §4); the fade is the reduced-motion path and matches --dur-base.
const SPRING = { type: 'spring', duration: 0.35, bounce: 0 } as const;
const FADE = { duration: 0.2, ease: 'easeOut' } as const;

export function Sheet({ open, onClose, title, description, closeLabel, children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('closed');
  const isSide = useSyncExternalStore(subscribeToSide, readSide, serverSide);
  const reduced = useReducedMotion();
  const dragControls = useDragControls();
  const titleId = useId();
  const descriptionId = useId();
  const mode: Mode = reduced ? 'fade' : isSide ? 'side' : 'bottom';
  const locked = phase !== 'closed';

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      setPhase('open');
    } else {
      setPhase((current) => (current === 'open' ? 'closing' : current));
    }
  }, [open]);

  // showModal makes the page inert but does not stop it scrolling behind the sheet.
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [locked]);

  function handleCancel(event: SyntheticEvent) {
    // Keep the dialog open so the exit animation can run; the parent flips `open`.
    event.preventDefault();
    onClose();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  function handleAnimationComplete(definition: unknown) {
    if (definition !== 'closed') return;
    dialogRef.current?.close();
    setPhase('closed');
  }

  function handleDragEnd(_event: unknown, info: PanInfo) {
    const height = panelRef.current?.offsetHeight ?? 0;
    if (shouldDismissSheet({ offset: info.offset.y, velocity: info.velocity.y, height })) onClose();
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled by the native cancel event; the click only dismisses on the backdrop.
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-phase={phase}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
    >
      <motion.div
        ref={panelRef}
        className={`${styles.panel} ${mode === 'side' ? styles.side : styles.bottom}`}
        custom={mode}
        variants={variants}
        initial="closed"
        animate={phase === 'open' ? 'open' : 'closed'}
        transition={mode === 'fade' ? FADE : SPRING}
        onAnimationComplete={handleAnimationComplete}
        drag={mode === 'bottom' ? 'y' : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={handleDragEnd}
      >
        {mode === 'bottom' ? (
          <div className={styles.handleZone} onPointerDown={(event) => dragControls.start(event)}>
            <span className={styles.handle} aria-hidden="true" />
          </div>
        ) : null}
        <header className={styles.header}>
          <div className={styles.heading}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className={styles.close} aria-label={closeLabel} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
      </motion.div>
    </dialog>
  );
}
