import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { yearPct } from '@/lib/story/navigate';
import type { StoryCopy, StoryPartView, StoryScreen } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import styles from './StoryFooter.module.css';

interface StoryFooterProps {
  parts: readonly StoryPartView[];
  part: StoryPartView;
  /** The screen on show, 0-based within the part. */
  idx: number;
  kind: StoryScreen['kind'];
  /** How far the gold fill reaches, 0-100. */
  pct: number;
  atStart: boolean;
  t: StoryCopy;
  onBack: () => void;
  onNext: () => void;
  onPart: (part: number) => void;
}

/** Back, the 23 years with the six parts on them, and Next; the ending keeps only Back. */
export function StoryFooter({
  parts,
  part,
  idx,
  kind,
  pct,
  atStart,
  t,
  onBack,
  onNext,
  onPart,
}: StoryFooterProps) {
  const count = part.screens.length;
  const progress = fill(t.story.progressText, { years: part.years, i: idx + 1, total: count });
  const marks = parts.map((p) => {
    const current = p.part === part.part;
    const values = { stop: p.stop, n: p.part, years: p.years, title: p.title };
    return {
      part: p.part,
      stop: p.stop,
      left: `${yearPct(p.stage.mark)}%`,
      state: current ? 'current' : p.part < part.part ? 'done' : 'todo',
      current,
      label: fill(current ? t.story.partMarkAriaCurrent : t.story.partMarkAria, values),
    };
  });
  const isFinal = kind === 'final';

  return (
    <footer className={styles.bar}>
      <Button
        variant="glass"
        tone="art"
        className={styles.pill}
        icon={<Icon name="left" size={16} className={styles.icon} />}
        aria-disabled={atStart || undefined}
        onClick={onBack}
      >
        {t.story.backButton}
      </Button>
      <div className={styles.middle}>
        {isFinal ? null : (
          <>
            {/* biome-ignore lint/a11y/useSemanticElements: a row of buttons on a timeline, not a form (the board's group). */}
            <div role="group" aria-label={t.story.sixPartsAria} className={styles.timeline}>
              <div className={styles.track}>
                <div className={styles.line} aria-hidden="true" />
                <div className={styles.fill} style={{ width: `${pct}%` }} aria-hidden="true" />
                {marks.map((m) => (
                  <button
                    key={m.part}
                    type="button"
                    className={styles.mark}
                    style={{ left: m.left }}
                    data-state={m.state}
                    aria-label={m.label}
                    aria-current={m.current ? 'step' : undefined}
                    onClick={() => onPart(m.part)}
                  >
                    <span className={styles.markDot} />
                    <span className={styles.markLabel}>{m.stop}</span>
                  </button>
                ))}
              </div>
              <div className={styles.progress}>
                <span className={styles.segments} aria-hidden="true">
                  {part.screens.map((screen, j) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: a part's screens are a fixed list that never reorders.
                      key={`${screen.kind}-${j}`}
                      className={styles.segment}
                      data-on={j <= idx || undefined}
                    />
                  ))}
                </span>
                <span className={styles.sub}>{progress}</span>
              </div>
            </div>
            <div className={styles.dots}>
              {/* biome-ignore lint/a11y/useSemanticElements: as the wide timeline above. */}
              <div role="group" aria-label={t.story.sixPartsAria} className={styles.dotRow}>
                {marks.map((m) => (
                  <button
                    key={m.part}
                    type="button"
                    className={styles.dotButton}
                    data-state={m.state}
                    aria-label={m.label}
                    aria-current={m.current ? 'step' : undefined}
                    onClick={() => onPart(m.part)}
                  >
                    <span className={styles.markDot} />
                  </button>
                ))}
              </div>
              <span className={styles.sub}>{progress}</span>
            </div>
          </>
        )}
      </div>
      {isFinal ? null : (
        <Button
          variant="primary"
          className={styles.pill}
          iconEnd={<Icon name="right" size={16} className={styles.icon} />}
          onClick={onNext}
        >
          {kind === 'end' ? t.story.nextPartButton : t.story.nextButton}
        </Button>
      )}
    </footer>
  );
}
