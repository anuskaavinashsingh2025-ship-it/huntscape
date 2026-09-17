'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { MAX_TEAM_SIZE } from '@/lib/team';
import { 
  Users, 
  Search, 
  ChevronRight, 
  Shield, 
  Filter, 
  Trophy, 
  Key, 
  MapPin, 
  X,
  Crown
} from 'lucide-react';

interface TeamMember {
  id: string;
  user_id: string;
  role_in_team: string;
  joined_at?: string;
  profiles?: {
    id: string;
    name: string;
    registration_number: string;
  };
}

interface Team {
  id: string;
  team_name: string;
  team_code: string;
  status: string;
  leader_id?: string;
  created_at: string;
  points?: number;
  earned_points?: number;
  docked_points?: number;
  fragments_count?: number;
  verifications_count?: number;
  team_members?: TeamMember[];
}

interface AdminTeamsClientProps {
  initialTeams: Team[];
}

export default function AdminTeamsClient({ initialTeams }: AdminTeamsClientProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'REGISTERED'>('ALL');

  // Filter teams based on search query and status filter
  const filteredTeams = useMemo(() => {
    return initialTeams.filter((team) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL' && team.status !== statusFilter) {
        return false;
      }

      // 2. Search Term Filter
      if (!searchTerm.trim()) return true;

      const q = searchTerm.toLowerCase().trim();
      const matchName = team.team_name.toLowerCase().includes(q);
      const matchCode = team.team_code.toLowerCase().includes(q);
      const matchMember = (team.team_members || []).some((m) => {
        const nameMatch = m.profiles?.name?.toLowerCase().includes(q);
        const regMatch = m.profiles?.registration_number?.toLowerCase().includes(q);
        return nameMatch || regMatch;
      });

      return matchName || matchCode || matchMember;
    });
  }, [initialTeams, searchTerm, statusFilter]);

  const activeCount = useMemo(() => {
    return initialTeams.filter((t) => t.status === 'ACTIVE').length;
  }, [initialTeams]);

  const totalMembers = useMemo(() => {
    return initialTeams.reduce((sum, t) => sum + (t.team_members?.length || 0), 0);
  }, [initialTeams]);

  return (
    <div className="space-y-6">
      {/* Header with Stats Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-wider">Squad Registry</h1>
          <p className="text-xs text-gray-400 font-mono">
            Command monitoring for all registered student squads and operational telemetry
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs font-mono">
          <div className="bg-gray-950/80 border border-gray-800 rounded-xl px-3.5 py-2">
            <span className="text-gray-500">Squads:</span>{' '}
            <span className="text-white font-bold">{initialTeams.length}</span>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3.5 py-2">
            <span className="text-emerald-500">Active:</span>{' '}
            <span className="text-emerald-400 font-bold">{activeCount}</span>
          </div>
          <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-3.5 py-2">
            <span className="text-cyan-500">Operatives:</span>{' '}
            <span className="text-cyan font-bold">{totalMembers}</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="glass-card-admin rounded-2xl p-4 border border-purple-500/20 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search squads by name, HSC-code, operative name, or registration no..."
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 pl-10 pr-9 py-2.5 text-xs text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-auto">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
              statusFilter === 'ALL'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'bg-gray-900 text-gray-400 hover:text-white border border-gray-800'
            }`}
          >
            All ({initialTeams.length})
          </button>
          <button
            onClick={() => setStatusFilter('ACTIVE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
              statusFilter === 'ACTIVE'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-gray-900 text-gray-400 hover:text-white border border-gray-800'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            onClick={() => setStatusFilter('REGISTERED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
              statusFilter === 'REGISTERED'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'bg-gray-900 text-gray-400 hover:text-white border border-gray-800'
            }`}
          >
            Forming ({initialTeams.length - activeCount})
          </button>
        </div>
      </div>

      {/* Result Count Status */}
      {searchTerm && (
        <div className="text-xs text-gray-400 px-1 flex items-center justify-between">
          <span>
            Showing <span className="font-bold text-white">{filteredTeams.length}</span> matching squad{filteredTeams.length === 1 ? '' : 's'}
          </span>
          <button
            onClick={() => setSearchTerm('')}
            className="text-purple-400 hover:underline text-[11px]"
          >
            Reset query
          </button>
        </div>
      )}

      {/* Teams Grid */}
      {filteredTeams.length === 0 ? (
        <div className="glass-card-admin rounded-2xl p-12 text-center border border-purple-500/20 space-y-3">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <Users className="h-7 w-7" />
          </div>
          <h2 className="text-base font-bold text-white uppercase tracking-wide">
            {initialTeams.length === 0 ? 'No Squads Registered' : 'No Matching Squads Found'}
          </h2>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            {initialTeams.length === 0
              ? 'Squads will appear here as soon as operatives register and form teams.'
              : `No squads match the search query "${searchTerm}". Try searching by squad code (e.g. HSC-), name, or registration number.`}
          </p>
          {(searchTerm || statusFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-gray-700 bg-gray-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-gray-700 transition-all"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTeams.map((team) => {
            const members = team.team_members || [];
            const memberCount = members.length;
            const points = team.points ?? 0;
            const fragments = team.fragments_count ?? 0;
            const verifications = team.verifications_count ?? 0;

            return (
              <Link
                key={team.id}
                href={`/admin/teams/${team.id}`}
                className="glass-card-admin rounded-2xl p-5 border border-gray-800/80 hover:border-purple-500/50 transition-all group flex flex-col justify-between relative overflow-hidden"
              >
                {/* Glow behind */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-purple-500/15 transition-all" />

                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="text-sm font-black text-white uppercase tracking-wider truncate group-hover:text-purple-300 transition-colors">
                        {team.team_name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold text-purple-400 bg-purple-950/60 px-2 py-0.5 rounded border border-purple-500/20">
                          {team.team_code}
                        </span>
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border flex items-center gap-1 ${
                            team.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-cyan-500/10 text-cyan border-cyan-500/30'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              team.status === 'ACTIVE' ? 'bg-emerald-400 animate-pulse' : 'bg-cyan'
                            }`}
                          />
                          {team.status === 'ACTIVE' ? 'READY' : 'FORMING'}
                        </span>
                      </div>
                    </div>

                    <div className="h-8 w-8 rounded-xl bg-gray-900/80 border border-gray-800 flex items-center justify-center text-gray-500 group-hover:text-purple-400 group-hover:border-purple-500/40 group-hover:scale-105 transition-all shrink-0">
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </div>

                  {/* Telemetry Metrics */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-gray-950/60 border border-gray-900 text-center font-mono">
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">Score</div>
                      <div className="text-xs font-bold text-emerald-400">
                        {points} <span className="text-[9px] text-gray-500">PTS</span>
                      </div>
                    </div>
                    <div className="border-x border-gray-900">
                      <div className="text-[9px] text-gray-500 uppercase">Keys</div>
                      <div className="text-xs font-bold text-cyan">
                        {fragments} <span className="text-[9px] text-gray-500">/6</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">Arrivals</div>
                      <div className="text-xs font-bold text-purple-400">
                        {verifications} <span className="text-[9px] text-gray-500">/6</span>
                      </div>
                    </div>
                  </div>

                  {/* Members Preview */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-gray-500 font-mono">
                      <span>OPERATIVES</span>
                      <span className="font-bold text-gray-400">{memberCount} / {MAX_TEAM_SIZE}</span>
                    </div>
                    <div className="space-y-1.5">
                      {members.map((member) => {
                        const isLeader =
                          member.role_in_team === 'LEADER' || team.leader_id === member.user_id;

                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-gray-900/40 border border-gray-800/40"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isLeader ? (
                                <Crown className="h-3 w-3 text-cyan shrink-0" />
                              ) : (
                                <div className="h-1.5 w-1.5 rounded-full bg-gray-600 shrink-0" />
                              )}
                              <span className="text-gray-300 truncate text-[11px]">
                                {member.profiles?.name || 'Operative'}
                              </span>
                            </div>
                            <span className="text-[10px] text-gray-500 font-mono shrink-0 ml-2">
                              {member.profiles?.registration_number || 'UNASSIGNED'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer timestamp */}
                <div className="mt-4 pt-3 border-t border-gray-800/60 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                  <span>Registered:</span>
                  <span>
                    {new Date(team.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
