import Navbar from '@/components/Navbar';
import JoinTeamFormClient from './JoinTeamFormClient';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function JoinTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const prefilledCode = params.code || '';
  
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get('huntscape_demo_user');
  let user = null;

  if (demoCookie) {
    try {
      user = JSON.parse(demoCookie.value);
    } catch {
      // ignore
    }
  } else {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        user = profile || { email: data.user.email, role: 'PLAYER' };
      }
    }
  }

  // Redirect if unauthenticated
  if (!user) {
    redirect(`/login?redirect=/register-team/join${prefilledCode ? `?code=${prefilledCode}` : ''}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-gray-950">
      <Navbar user={user} />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <JoinTeamFormClient user={user} prefilledCode={prefilledCode} />
      </main>
    </div>
  );
}
