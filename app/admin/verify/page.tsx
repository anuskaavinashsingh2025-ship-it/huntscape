import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import VerifyControlClient from './VerifyControlClient';

// Helper: check if admin
async function checkAdmin(supabase: any, demoCookieValue?: string) {
  if (demoCookieValue) {
    try {
      const user = JSON.parse(demoCookieValue);
      return user.role === 'ADMIN';
    } catch {
      return false;
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return false;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .single();

  const { data: adminRecord } = await supabase
    .from('admin_users')
    .select('active')
    .eq('user_id', authData.user.id)
    .single();

  return profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
}

export default async function AdminVerifyPage() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // 1. Check Admin privileges
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) {
      return (
        <div className="p-8 text-center border border-red-500/20 bg-red-500/10 rounded-2xl text-red-400">
          Access Denied. Admin privileges required.
        </div>
      );
    }
  } else {
    const supabase = await createClient();
    const isAdmin = await checkAdmin(supabase);
    if (!isAdmin) {
      return (
        <div className="p-8 text-center border border-red-500/20 bg-red-500/10 rounded-2xl text-red-400">
          Access Denied. Admin privileges required.
        </div>
      );
    }
  }

  // 2. Fetch Data
  let teams: any[] = [];
  let checkpoints: any[] = [];
  let verifications: any[] = [];
  let assignments: any[] = [];
  let challenges: any[] = [];
  let attempts: any[] = [];

  if (!supabaseUrl) {
    // --- MOCK MODE ---
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    const demoVerifCookie = cookieStore.get('huntscape_demo_verifications');
    const demoCompCookie = cookieStore.get('huntscape_demo_completed_challenges');
    const demoFailCookie = cookieStore.get('huntscape_demo_failed_challenges');
    const demoAttemptCookie = cookieStore.get('huntscape_demo_challenge_attempts');
    const demoCheckpointsCookie = cookieStore.get('huntscape_demo_checkpoints');

    let mockCheckpoints = [
      { id: 'mc-sjt', label: 'SJT (Silver Jubilee Tower)', challenge_id: 'c-cipher', display_order: 1 },
      { id: 'mc-tt', label: 'TT (Technology Tower)', challenge_id: 'c-packets', display_order: 2 },
      { id: 'mc-netaji', label: 'Netaji Auditorium', challenge_id: 'c-stego', display_order: 3 },
      { id: 'mc-mb', label: 'MB (Main Building)', challenge_id: 'c-reversing', display_order: 4 },
      { id: 'mc-chith', label: 'Chith Vihar Garden', challenge_id: 'c-sql', display_order: 5 },
      { id: 'mc-gdnaidu', label: 'GD Naidu Hall', challenge_id: 'c-extraction', display_order: 6 }
    ];

    if (demoCheckpointsCookie) {
      try {
        mockCheckpoints = JSON.parse(demoCheckpointsCookie.value);
      } catch {}
    }

    checkpoints = mockCheckpoints;

    challenges = [
      { id: 'c-cipher', title: 'Cryptographic Anomalies', description: 'Decrypt ciphers.' },
      { id: 'c-packets', title: 'Network Sniffer SJT', description: 'Capture ciphers.' },
      { id: 'c-stego', title: 'Steganography Hunt Lobby', description: 'Find pixels.' },
      { id: 'c-reversing', title: 'Logic Gate Extraction', description: 'Decode gates.' },
      { id: 'c-sql', title: 'SQL Injection Lab Chith', description: 'Inject SQL.' },
      { id: 'c-extraction', title: 'Physical Key Decoder', description: 'Decrypt values.' }
    ];

    let mockTeams = [];
    if (demoTeamsCookie) {
      try {
        mockTeams = JSON.parse(demoTeamsCookie.value);
      } catch {}
    }

    let mockVerifs: any[] = [];
    if (demoVerifCookie) {
      try {
        mockVerifs = JSON.parse(demoVerifCookie.value);
      } catch {}
    }
    verifications = mockVerifs;

    let mockAttempts: any[] = [];
    if (demoAttemptCookie) {
      try {
        mockAttempts = JSON.parse(demoAttemptCookie.value);
      } catch {}
    }
    attempts = mockAttempts;

    let compIds: string[] = [];
    if (demoCompCookie) {
      try {
        compIds = JSON.parse(demoCompCookie.value);
      } catch {}
    }

    let failIds: string[] = [];
    if (demoFailCookie) {
      try {
        failIds = JSON.parse(demoFailCookie.value);
      } catch {}
    }

    // Build mock teams summary list
    teams = mockTeams.map((t: any) => {
      const teamVerifsCount = mockVerifs.filter((v: any) => v.team_id === t.id).length;
      const teamSolvedCount = mockAttempts.filter((a: any) => a.team_id === t.id && a.is_correct).length;
      return {
        id: t.id,
        team_name: t.team_name,
        team_code: t.team_code,
        member_count: t.members ? t.members.length : 1,
        solved_count: teamSolvedCount,
        verif_count: teamVerifsCount,
        current_stage: Math.min(6, teamSolvedCount + 1)
      };
    });

    // Build mock challenge assignments
    mockTeams.forEach((t: any) => {
      // Find verified checkpoints for team
      const tVerifs = mockVerifs.filter((v: any) => v.team_id === t.id);
      tVerifs.forEach((v: any) => {
        const cp = mockCheckpoints.find(c => c.id === v.checkpoint_id);
        if (cp && cp.challenge_id) {
          const isComp = compIds.includes(cp.challenge_id);
          const isFail = failIds.includes(cp.challenge_id);
          assignments.push({
            team_id: t.id,
            challenge_id: cp.challenge_id,
            status: isComp ? 'SOLVED' : (isFail ? 'FAILED' : 'UNLOCKED')
          });
        }
      });
    });

  } else {
    // --- LIVE SUPABASE ---
    const supabase = await createClient();
    
    // Fetch checkpoints
    const { data: dbCheckpoints } = await supabase
      .from('map_checkpoints')
      .select('*')
      .order('display_order', { ascending: true });
    
    checkpoints = dbCheckpoints || [];

    // Fetch challenges
    const { data: dbChallenges } = await supabase
      .from('challenges')
      .select('*');
    
    challenges = dbChallenges || [];

    // Fetch verifications
    const { data: dbVerifs } = await supabase
      .from('team_checkpoint_verifications')
      .select('*');
    
    verifications = dbVerifs || [];

    // Fetch assignments
    const { data: dbAssignments } = await supabase
      .from('challenge_assignments')
      .select('*');
    
    assignments = dbAssignments || [];

    // Fetch attempts
    const { data: dbAttempts } = await supabase
      .from('challenge_attempts')
      .select('*');
    
    attempts = dbAttempts || [];

    // Fetch teams
    const { data: dbTeams } = await supabase
      .from('teams')
      .select('id, team_name, team_code, status, current_checkpoint_id');

    const teamList = dbTeams || [];

    for (const t of teamList) {
      // Count members
      const { count: memberCount } = await supabase
        .from('team_members')
        .select('*', { count: 'exact', head: true })
        .eq('team_id', t.id);

      const teamVerifsCount = verifications.filter(v => v.team_id === t.id).length;
      const teamSolvedCount = assignments.filter(a => a.team_id === t.id && (a.status === 'SOLVED' || a.status === 'COMPLETED')).length;

      teams.push({
        id: t.id,
        team_name: t.team_name,
        team_code: t.team_code,
        member_count: memberCount || 0,
        solved_count: teamSolvedCount,
        verif_count: teamVerifsCount,
        current_stage: Math.min(6, teamSolvedCount + 1),
        current_checkpoint_id: t.current_checkpoint_id ?? null
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Physical Verification Gate</h1>
        <p className="text-sm text-gray-400">Search teams, view checkpoint stage timelines, and physically approve arrivals to dispatch ciphers.</p>
      </div>

      <VerifyControlClient 
        teams={teams}
        checkpoints={checkpoints}
        verifications={verifications}
        assignments={assignments}
        challenges={challenges}
        attempts={attempts}
      />
    </div>
  );
}
