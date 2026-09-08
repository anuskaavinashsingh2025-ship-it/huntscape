import { getTeamCheckpointStatusAction } from '@/lib/actions/checkpoint';
import { getAllTeamsWithMembersAction } from '@/lib/actions/team';
import { ArrowLeft, MapPin, Shield, Target, Lock, Unlock, Check, XCircle, Clock, Users, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import TeamDetailClient from './TeamDetailClient';

export default async function AdminTeamDetailPage({ params }: { params: { teamId: string } }) {
  const { teamId } = params;
  
  // Fetch team details
  const teamsRes = await getAllTeamsWithMembersAction();
  const teams = teamsRes.success ? (teamsRes.teams || []) : [];
  const team = teams.find((t: any) => t.id === teamId);

  // Fetch checkpoint status
  const statusRes = await getTeamCheckpointStatusAction(teamId);
  const checkpointStatus = statusRes.success ? (statusRes.checkpointStatus || []) : [];

  if (!team) {
    return (
      <div className="space-y-6">
        <Link href="/admin/teams" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Teams
        </Link>
        <div className="glass-card-admin rounded-2xl p-12 text-center border border-purple-500/20">
          <h2 className="text-lg font-bold text-white">Team Not Found</h2>
          <p className="mt-2 text-xs text-gray-400">The requested team does not exist or you do not have access.</p>
        </div>
      </div>
    );
  }

  const members = team.team_members || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/teams" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Teams
        </Link>
      </div>

      {/* Team Info Header */}
      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white uppercase tracking-wider">{team.team_name}</h1>
              <span className="text-sm font-mono text-purple-400 bg-purple-950/50 px-3 py-1 rounded border border-purple-500/20">
                {team.team_code}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-400">
              <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                team.status === 'ACTIVE' 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : team.status === 'REGISTERED'
                  ? 'bg-cyan-500/10 text-cyan border border-cyan-500/20'
                  : 'bg-gray-800 text-gray-400 border border-gray-700'
              }`}>
                {team.status}
              </span>
              <span>{members.length} / 4 Members</span>
            </div>
          </div>

          {/* Members List */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase text-gray-500">Squad Roster</div>
            <div className="flex flex-wrap gap-2">
              {members.map((member: any) => (
                <div key={member.id} className="flex items-center gap-2 bg-gray-950/60 border border-gray-800 rounded-lg px-3 py-1.5">
                  <div className={`h-2 w-2 rounded-full ${
                    member.role_in_team === 'LEADER' ? 'bg-cyan' : 'bg-gray-600'
                  }`} />
                  <span className="text-xs text-gray-300">{member.profiles?.name}</span>
                  <span className="text-[9px] text-gray-600 font-mono">{member.profiles?.registration_number}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Checkpoint Status Grid */}
      <TeamDetailClient 
        teamId={teamId}
        initialCheckpointStatus={checkpointStatus}
      />
    </div>
  );
}
