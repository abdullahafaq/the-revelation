import { ProfileSkeleton } from '@/components/profile/ProfileSkeleton';
import { copy } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';

export default function Loading() {
  return (
    <ProfileSkeleton
      imageKey={getSite().heroes.profile}
      badgeLabel={copy('profile.guestName')}
      loadingLabel={copy('common.loading')}
    />
  );
}
