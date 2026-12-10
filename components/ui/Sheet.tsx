'use client';

import { motion, type PanInfo, useDragControls, type Variants } from 'motion/react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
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
  /** Once it has finished leaving and the focus is back on the page, where a live line is heard again. */
  onClosed?(): void;
  title: string;
  description?: string;
  closeLabel: string;
  /** Stays above the scrolling body, under the title (tabs). */
  toolbar?: ReactNode;
  /** Optional control placed beside the close button in the header. */
  headerAction?: ReactNode;
  /** Stays below the scrolling body (previous / next). */
  footer?: ReactNode;
  /** When this changes the body scrolls back to the top (a new verse or tab in the same sheet). */
  scrollKey?: string;
  /** The width (px) from which it slides in from the side; below it rises from the bottom. */
  sideFrom?: number;
  /** Opens non-modally (`dialog.show()`) docked to the right edge with no backdrop or scroll lock. */
  docked?: boolean;
  children: ReactNode;
}

type Phase = 'closed' | 'open' | 'closing';
type Mode = 'side' | 'bottom' | 'fade';

const SIDE_FROM = 744;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

// Media queries read through useSyncExternalStore with fixed server snapshots, so the first client
// render matches the server HTML and only then switches.
function subscribeTo(query: string) {
  return (onChange: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  };
}
const subscribeToReduced = subscribeTo(REDUCED_QUERY);
const readReduced = () => window.matchMedia(REDUCED_QUERY).matches;
const serverSide = () => true;
const serverReduced = () => false;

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

export function Sheet({
  open,
  onClose,
  onClosed,
  title,
  description,
  closeLabel,
  toolbar,
  headerAction,
  footer,
  scrollKey,
  sideFrom = SIDE_FROM,
  docked = false,
  children,
}: SheetProps) {
  const sideQuery = `(min-width: ${sideFrom}px)`;
  const subscribeToSide = useMemo(() => subscribeTo(sideQuery), [sideQuery]);
  const readSide = useCallback(() => window.matchMedia(sideQuery).matches, [sideQuery]);
  const bodyRef = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scrollKey is the trigger, not a value read here.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [scrollKey]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('closed');
  const isSide = useSyncExternalStore(subscribeToSide, readSide, serverSide);
  const reduced = useSyncExternalStore(subscribeToReduced, readReduced, serverReduced);
  const dragControls = useDragControls();
  const titleId = useId();
  const descriptionId = useId();
  const pressedBackdrop = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const openedAsDocked = useRef<boolean | null>(null);
  // Layout follows the viewport; reduced motion only swaps the slide for a fade.
  const mode: Mode = reduced ? 'fade' : isSide ? 'side' : 'bottom';
  const locked = phase !== 'closed' && !docked;

  // Escape, the backdrop and the close button can race while the exit runs; close once.
  function requestClose() {
    if (phase === 'open') onClose();
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        if (docked) {
          previousFocus.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          dialog.show();
          panelRef.current?.focus({ preventScroll: true });
        } else {
          dialog.showModal();
        }
        openedAsDocked.current = docked;
      } else if (openedAsDocked.current !== docked) {
        dialog.close();
        if (docked) {
          dialog.show();
          panelRef.current?.focus({ preventScroll: true });
        } else {
          dialog.showModal();
        }
        openedAsDocked.current = docked;
      }
      setPhase('open');
    } else {
      setPhase((current) => (current === 'open' ? 'closing' : current));
    }
  }, [open, docked]);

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
    requestClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    // Non-modal dialogs do not fire native `cancel` on Escape; close only when focus is inside.
    if (docked && event.key === 'Escape' && phase === 'open') {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
    }
  }

  // A text selection that starts in the panel and ends over the backdrop still fires a click on
  // the dialog, so only a press that both starts and ends on the backdrop closes it.
  function handleBackdropPointerDown(event: PointerEvent<HTMLDialogElement>) {
    if (docked) return;
    pressedBackdrop.current = event.target === event.currentTarget;
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (docked) return;
    if (pressedBackdrop.current && event.target === event.currentTarget) requestClose();
    pressedBackdrop.current = false;
  }

  function handleAnimationComplete(definition: unknown) {
    // Only a real close finishes here: the mount-time "closed" completion can land after an open
    // that happened on arrival (the reader's #story), and must not shut that sheet.
    if (definition !== 'closed' || phase !== 'closing') return;
    const wasDocked = openedAsDocked.current === true;
    openedAsDocked.current = null;
    dialogRef.current?.close();
    setPhase('closed');
    if (wasDocked) {
      const trigger = previousFocus.current;
      previousFocus.current = null;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    }
    onClosed?.();
  }

  function handleDragEnd(_event: unknown, info: PanInfo) {
    const height = panelRef.current?.offsetHeight ?? 0;
    if (shouldDismissSheet({ offset: info.offset.y, velocity: info.velocity.y, height })) requestClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-phase={phase}
      data-docked={docked ? '' : undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onKeyDown={handleKeyDown}
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <motion.div
        ref={panelRef}
        tabIndex={docked ? -1 : undefined}
        className={`${styles.panel} ${isSide ? styles.side : styles.bottom}`}
        custom={mode}
        variants={variants}
        initial="closed"
        animate={phase === 'open' ? 'open' : 'closed'}
        transition={mode === 'fade' ? FADE : SPRING}
        onAnimationComplete={handleAnimationComplete}
        drag={!isSide && !reduced ? 'y' : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={handleDragEnd}
      >
        {!isSide ? (
          <div className={styles.handleZone} onPointerDown={(event) => dragControls.start(event)}>
            <span className={styles.handle} aria-hidden="true" />
          </div>
        ) : null}
        <header className={styles.header} data-toolbar={toolbar ? '' : undefined}>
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
          <div className={styles.headerActions}>
            {headerAction}
            <button type="button" className={styles.close} aria-label={closeLabel} onClick={requestClose}>
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>
        {toolbar ? <div className={styles.toolbar}>{toolbar}</div> : null}
        <div ref={bodyRef} className={styles.body}>
          {children}
        </div>
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </motion.div>
    </dialog>
  );
}
