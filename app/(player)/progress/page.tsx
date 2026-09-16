import { getProgressDetailsAction } from '@/lib/actions/challenge';
import ProgressClient from './ProgressClient';

export default async function PlayerProgressPage() {
  const res = await getProgressDetailsAction();
  const hasTeam = res.success ? (res.hasTeam ?? false) : false;
  const stats = res.success ? (res.stats || null) : null;
  const timeline = res.success ? (res.timeline || []) : [];
  const fragments = res.success ? (res.fragments || []) : [];
  const eventName = res.success ? (res.eventName || 'HUNTSCAPE 2026') : 'HUNTSCAPE 2026';
  const endTimeISO = res.success ? (res.endTimeISO || null) : null;
  const hasActiveChallenge = res.success ? (res.hasActiveChallenge ?? false) : false;
  const currentTargetCheckpoint = res.success ? (res.currentTargetCheckpoint || null) : null;

  return (
    <div className="space-y-6">
      <ProgressClient 
        hasTeam={hasTeam}
        stats={stats}
        timeline={timeline}
        fragments={fragments}
        eventName={eventName}
        endTimeISO={endTimeISO}
        hasActiveChallenge={hasActiveChallenge}
        currentTargetCheckpoint={currentTargetCheckpoint}
      />
    </div>
  );
}
