import { WelcomeSkeleton } from '@/components/welcome/WelcomeSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <WelcomeSkeleton label={copy('onboarding.loading')} />;
}
