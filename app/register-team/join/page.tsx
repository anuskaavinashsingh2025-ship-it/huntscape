import Navbar from '@/components/Navbar';
import JoinTeamFormClient from './JoinTeamFormClient';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getTeamByCodeAction } from '@/lib/actions/team';

export default async function JoinTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const prefilledCode = (params.code || '').trim().toUpperCase();
  
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect(`/login?redirect=/register-team/join${prefilledCode ? `?code=${prefilledCode}` : ''}`);
  }

  // Fetch profile and current squad membership in parallel
  const [{ data: profile }, { data: membershipRecord }] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle(),
    supabase
      .from('team_members')
      .select('team_id, role_in_team, teams ( id, team_name, team_code )')
      .eq('user_id', authData.user.id)
      .maybeSingle(),
  ]);

  const user = profile || { email: authData.user.email, role: 'PLAYER' };

  let currentTeam: { id: string; team_name: string; team_code: string; role_in_team: string } | null = null;
  if (membershipRecord?.teams) {
    const t = membershipRecord.teams as any;
    currentTeam = {
      id: t.id,
      team_name: t.team_name,
      team_code: t.team_code,
      role_in_team: membershipRecord.role_in_team
    };
  }

  // Preload team details on server if prefilled code is provided
  let initialTeamDetails = null;
  let initialError: string | null = null;

  if (prefilledCode) {
    const res = await getTeamByCodeAction(prefilledCode);
    if (res.success && res.team) {
      initialTeamDetails = res.team;
    } else {
      initialError = res.error || 'Team code not found.';
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-black">
      <Navbar user={user} />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <JoinTeamFormClient 
          user={user} 
          prefilledCode={prefilledCode}
          initialTeamDetails={initialTeamDetails}
          initialError={initialError}
          currentTeam={currentTeam}
        />
      </main>
    </div>
  );
}
