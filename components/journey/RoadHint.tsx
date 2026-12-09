import { Icon } from '@/components/ui/Icon';
import styles from './RoadHint.module.css';

interface RoadHintProps {
  text: string;
  onGo: () => void;
}

/** The pill at the road's right edge: what's still ahead ("3 more in this chapter", "Next: …"). */
export function RoadHint({ text, onGo }: RoadHintProps) {
  return (
    <button type="button" className={styles.hint} onClick={onGo}>
      <Icon name="arrow" size={14} className={styles.arrow} />
      {text}
    </button>
  );
}
