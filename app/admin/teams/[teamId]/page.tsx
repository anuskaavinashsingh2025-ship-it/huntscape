import { getTeamCheckpointStatusAction } from '@/lib/actions/checkpoint';
import { adminGetTeamDetailAction } from '@/lib/actions/team';
import { ArrowLeft, Users } from 'lucide-react';
import Link from 'next/link';
import TeamDetailClient from './TeamDetailClient';

export const dynamic = 'force-dynamic';

export default async function AdminTeamDetailPage({ 
  params 
}: { 
  params: Promise<{ teamId: string }> 
}) {
  const { teamId } = await params;
  
  // Concurrently fetch team details and checkpoint progress
  const [teamRes, statusRes] = await Promise.all([
    adminGetTeamDetailAction(teamId),
    getTeamCheckpointStatusAction(teamId)
  ]);

  if (!teamRes.success || !teamRes.team) {
    return (
      <div className="space-y-6">
        <Link 
          href="/admin/teams" 
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Squad Registry
        </Link>
        <div className="glass-card-admin rounded-2xl p-12 text-center border border-purple-500/20 space-y-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-white uppercase tracking-wider">Squad Not Found</h2>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            The requested squad does not exist, has been disbanded, or you do not have administrative privileges to view it.
          </p>
          <div className="pt-2">
            <Link
              href="/admin/teams"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white transition-all shadow-md shadow-purple-600/30"
            >
              Return to Registry
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const team = teamRes.team;
  const members = teamRes.members || [];
  const checkpointStatus = statusRes.success ? (statusRes.checkpointStatus || []) : [];
  const penalties = teamRes.penalties || [];

  return (
    <div className="space-y-6">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link 
          href="/admin/teams" 
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-purple-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Squad Registry
        </Link>

        <span className="text-[11px] font-mono text-gray-500">
          Organizer Command Console &bull; Squad #{team.team_code}
        </span>
      </div>

      {/* Main Interactive Team Detail Client */}
      <TeamDetailClient 
        teamId={teamId}
        initialTeam={team}
        initialMembers={members}
        initialCheckpointStatus={checkpointStatus}
        penalties={penalties}
      />
    </div>
  );
}
