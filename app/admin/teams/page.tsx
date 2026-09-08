import { getAllTeamsWithMembersAction } from '@/lib/actions/team';
import { Users, Shield, Search, ChevronRight } from 'lucide-react';
import Link from 'next/link';

export default async function AdminTeamsPage() {
  const res = await getAllTeamsWithMembersAction();
  const teams = res.success ? (res.teams || []) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Team Operations</h1>
          <p className="text-sm text-gray-400">Monitor all registered squads and member status</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="glass-card-admin rounded-2xl p-4 border border-purple-500/20">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search teams by name or code..."
            className="w-full rounded-xl border border-gray-800 bg-gray-900 pl-11 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Teams Grid */}
      {teams.length === 0 ? (
        <div className="glass-card-admin rounded-2xl p-12 text-center border border-purple-500/20">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 mb-4">
            <Users className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-white">No Teams Registered</h2>
          <p className="mt-2 text-xs text-gray-400">
            Teams will appear here once players register and form squads.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((team: any) => {
            const members = team.team_members || [];
            const memberCount = members.length;

            return (
              <Link
                key={team.id}
                href={`/admin/teams/${team.id}`}
                className="glass-card-admin rounded-2xl p-5 border border-gray-800 hover:border-purple-500/40 transition-all group"
              >
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wide">
                        {team.team_name}
                      </h3>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-purple-400 bg-purple-950/50 px-2 py-0.5 rounded border border-purple-500/20">
                          {team.team_code}
                        </span>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                          team.status === 'ACTIVE' 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : team.status === 'REGISTERED'
                            ? 'bg-cyan-500/10 text-cyan border border-cyan-500/20'
                            : 'bg-gray-800 text-gray-400 border border-gray-700'
                        }`}>
                          {team.status}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-600 group-hover:text-purple-400 transition-colors" />
                  </div>

                  {/* Members Preview */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-gray-500">
                      <span>Members</span>
                      <span className="font-mono">{memberCount} / 4</span>
                    </div>
                    <div className="space-y-1.5">
                      {members.slice(0, 3).map((member: any) => (
                        <div key={member.id} className="flex items-center gap-2 text-xs">
                          <div className={`h-1.5 w-1.5 rounded-full ${
                            member.role_in_team === 'LEADER' ? 'bg-cyan' : 'bg-gray-600'
                          }`} />
                          <span className="text-gray-300 truncate">{member.profiles?.name}</span>
                          <span className="text-[9px] text-gray-600 font-mono">
                            {member.profiles?.registration_number}
                          </span>
                        </div>
                      ))}
                      {memberCount > 3 && (
                        <div className="text-[10px] text-gray-500 pl-3.5">
                          +{memberCount - 3} more member{memberCount > 4 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
