import { Icon } from '@/components/ui/Icon';
import { endRoad, roadY } from '@/lib/ui/end-road';
import styles from './EndRoad.module.css';

interface RoadStop {
  number: number;
  name: string;
  read: boolean;
}

interface EndRoadProps {
  prev: RoadStop | null;
  here: RoadStop;
  next: RoadStop | null;
  /** When this is the last surah of its Journey chapter: the post naming the next one. */
  sign: string | null;
  /** The gold light flows from the previous stop once this surah is read (board rv-flow). */
  flowing: boolean;
}

const ROAD = endRoad();
const { width: W, height: H } = ROAD.viewBox;
/** Where the era signpost stands on the road (board: x = 343). */
const SIGN_X = 343;

function Stop({ stop, x, here }: { stop: RoadStop; x: number; here: boolean }) {
  const style = { left: `${(x / W) * 100}%`, top: `${(roadY(x) / H) * 100}%` };
  return (
    <span className={styles.anchor} style={style}>
      {here && stop.read ? <span className={styles.halo} /> : null}
      <span className={styles.stop} data-here={here || undefined} data-read={stop.read || undefined}>
        {stop.read ? <Icon name="check" size={here ? 15 : 12} /> : stop.number}
      </span>
      <span className={styles.name} data-here={here || undefined}>
        {stop.name}
      </span>
    </span>
  );
}

/** The end-of-surah road: the previous and next surahs in revelation order around this one. */
export function EndRoad({ prev, here, next, sign, flowing }: EndRoadProps) {
  const flow = ROAD.flow(prev ? ROAD.stopX.prev : 40, ROAD.stopX.here);
  return (
    <div className={styles.road} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} aria-hidden="true">
        <path d={ROAD.d} className={styles.shadow} />
        <path d={ROAD.d} className={styles.edge} />
        <path d={ROAD.d} className={styles.sand} />
        {flowing && prev ? (
          <path
            d={flow.d}
            className={styles.flow}
            style={{ strokeDasharray: flow.len, ['--flow-length' as string]: flow.len }}
          />
        ) : null}
        <path d={ROAD.d} className={styles.track} />
      </svg>
      {prev ? <Stop stop={prev} x={ROAD.stopX.prev} here={false} /> : null}
      <Stop stop={here} x={ROAD.stopX.here} here />
      {next ? <Stop stop={next} x={ROAD.stopX.next} here={false} /> : null}
      {sign ? (
        <span
          className={styles.anchor}
          style={{ left: `${(SIGN_X / W) * 100}%`, top: `${(roadY(SIGN_X) / H) * 100}%` }}
        >
          <span className={styles.post} />
          <span className={styles.sign}>{sign}</span>
        </span>
      ) : null}
    </div>
  );
}
