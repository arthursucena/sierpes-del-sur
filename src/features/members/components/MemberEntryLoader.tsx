import { EmeraldEntrance } from '../../../components/emerald/EmeraldEntrance';

interface MemberEntryLoaderProps {
  onComplete?: () => void;
}

export function MemberEntryLoader({ onComplete }: MemberEntryLoaderProps) {
  return <EmeraldEntrance onComplete={onComplete ?? (() => {})} />;
}
