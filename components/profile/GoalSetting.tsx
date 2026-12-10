'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAccount } from '@/lib/account/AccountProvider';
import { GOAL_MONTHS_DEFAULT } from '@/lib/profile/goal-flow';
import { createGoalPicker, type GoalPicker, type GoalPickerView } from '@/lib/profile/goal-picker';
import { useProgress, useSyncStores } from '@/lib/progress/ProgressProvider';
import type { Goal } from '@/lib/progress/types';
import { fill } from '@/lib/text/template';
import { useReducedMotion } from '@/lib/ui/motion';
import styles from './GoalSetting.module.css';
import { MonthsStepper } from './MonthsStepper';
import { useProfileFocus } from './ProfileFocus';

interface GoalSettingCopy {
  settingReadingGoal: string;
  goalOptionSurah: string;
  goalOptionJuz: string;
  goalOptionMonths: string;
  goalOptionMonthsOne: string;
  goalOptionOwn: string;
  goalFromQuranId: string;
  goalReplaceConfirm: string;
  goalReplaceButton: string;
  goalRemoveConfirm: string;
  goalRemoveButton: string;
  goalKeepButton: string;
  goalSavedQuranId: string;
  goalSavedDevice: string;
  goalSaveFailed: string;
  goalConflict: string;
  goalTryAgain: string;
  goalMonthsValue: string;
  goalMonthsValueOne: string;
  goalMonthsLess: string;
  goalMonthsMore: string;
}

interface GoalSettingProps {
  copy: GoalSettingCopy;
  /** Read out while the row loads. */
  loadingLabel: string;
}

const KINDS = ['surah', 'juz', 'months', 'own'] as const satisfies readonly Goal['kind'][];

function options(copy: GoalSettingCopy, months: number) {
  const labels: Record<Goal['kind'], string> = {
    surah: copy.goalOptionSurah,
    juz: copy.goalOptionJuz,
    months: months === 1 ? copy.goalOptionMonthsOne : fill(copy.goalOptionMonths, { n: months }),
    own: copy.goalOptionOwn,
  };
  return KINDS.map((kind) => ({ value: kind, label: labels[kind] }));
}

/** The one line the row says: the confirm it is waiting on, else how the last save went. */
function line(view: GoalPickerView, copy: GoalSettingCopy): string {
  if (view.confirm === 'replace') return copy.goalReplaceConfirm;
  if (view.confirm === 'remove') return copy.goalRemoveConfirm;
  if (view.status === 'saved-account') return copy.goalSavedQuranId;
  if (view.status === 'saved-device') return copy.goalSavedDevice;
  if (view.status === 'failed') return copy.goalSaveFailed;
  if (view.status === 'conflict') return copy.goalConflict;
  return '';
}

function GoalRowSkeleton({ copy, loadingLabel }: GoalSettingProps) {
  return (
    <div className={styles.card} role="status" aria-busy="true">
      <span className="visually-hidden">{loadingLabel}</span>
      <div className={styles.row} aria-hidden="true">
        <span className={styles.label}>{copy.settingReadingGoal}</span>
        <span className={styles.ghost} inert>
          <span className={styles.unseen}>
            <SegmentedControl
              size="row"
              label=""
              value={null}
              onChange={() => undefined}
              options={options(copy, GOAL_MONTHS_DEFAULT)}
            />
          </span>
          <Skeleton shape="pill" width="100%" height="100%" className={styles.cover} />
        </span>
      </div>
    </div>
  );
}

function GoalRow({ picker, copy, loadingLabel }: GoalSettingProps & { picker: GoalPicker }) {
  const view = useSyncExternalStore(picker.subscribe, picker.view, picker.view);
  const focus = useProfileFocus();
  const reduced = useReducedMotion();
  const goal = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  // Set when the reader presses a button that goes away once pressed (a confirm's, Try again).
  const acted = useRef(false);

  useEffect(() => {
    if (focus !== 'goal' || !view.loaded || scrolled.current) return;
    scrolled.current = true;
    goal.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [focus, view.loaded, reduced]);

  // Its button gone, the focus goes back to the pills rather than falling to the page.
  useEffect(() => {
    if (!acted.current || view.confirm !== null || view.canRetry) return;
    acted.current = false;
    goal.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
  }, [view.confirm, view.canRetry]);

  const act = (action: () => void) => () => {
    acted.current = true;
    action();
  };

  if (!view.loaded) return <GoalRowSkeleton copy={copy} loadingLabel={loadingLabel} />;

  const said = line(view, copy);
  return (
    <div className={styles.card}>
      <div ref={goal} id="set-goal" className={styles.goal} data-flash={focus === 'goal' || undefined}>
        <div className={styles.row}>
          <span className={styles.text}>
            <span className={styles.label}>{copy.settingReadingGoal}</span>
            {view.fromQuranId ? <span className={styles.sub}>{copy.goalFromQuranId}</span> : null}
          </span>
          <SegmentedControl
            size="row"
            activation="manual"
            label={copy.settingReadingGoal}
            value={view.checked}
            options={options(copy, view.months)}
            onChange={(value) => {
              const kind = KINDS.find((k) => k === value);
              if (kind) picker.pick(kind);
            }}
          />
        </div>
        <div className={styles.extras}>
          {view.stepper ? (
            <MonthsStepper
              months={view.months}
              onChange={picker.setMonths}
              copy={{
                label: copy.settingReadingGoal,
                value: copy.goalMonthsValue,
                valueOne: copy.goalMonthsValueOne,
                less: copy.goalMonthsLess,
                more: copy.goalMonthsMore,
              }}
            />
          ) : null}
          <p className={styles.line} role="status">
            {said}
          </p>
          {view.confirm ? (
            <div className={styles.actions}>
              <Button size="sm" onClick={act(picker.confirm)}>
                {view.confirm === 'replace' ? copy.goalReplaceButton : copy.goalRemoveButton}
              </Button>
              <Button size="sm" variant="glass" onClick={act(picker.keep)}>
                {copy.goalKeepButton}
              </Button>
            </div>
          ) : null}
          {view.canRetry ? (
            <Button variant="link" size="sm" onClick={act(picker.retry)}>
              {copy.goalTryAgain}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Settings' reading goal (Profile board segRows, "set-goal"): saved on this device, and signed in
 * also to Quran ID, whose goal a confirm guards before it is replaced or removed.
 */
export function GoalSetting({ copy, loadingLabel }: GoalSettingProps) {
  const { status } = useAccount();
  const store = useProgress();
  const { quranId } = useSyncStores();
  const [picker, setPicker] = useState<GoalPicker | null>(null);

  // Not before `/api/auth/me` answers: a signed-in reader's pick must not be saved as signed out.
  useEffect(() => {
    if (status === 'loading') return;
    const next = createGoalPicker({ store, account: quranId });
    setPicker(next);
    return () => next.dispose();
  }, [status, store, quranId]);

  if (!picker) return <GoalRowSkeleton copy={copy} loadingLabel={loadingLabel} />;
  return <GoalRow picker={picker} copy={copy} loadingLabel={loadingLabel} />;
}
