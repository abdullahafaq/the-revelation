import { PractiseSkeleton } from '@/components/practise/PractiseSkeleton';
import { ReciteSkeleton } from '@/components/recite/ReciteSkeleton';

export default function PractiseLoading() {
  return (
    <ReciteSkeleton page="practise">
      <PractiseSkeleton />
    </ReciteSkeleton>
  );
}
