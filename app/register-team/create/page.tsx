import Navbar from '@/components/Navbar';
import CreateTeamFormClient from './CreateTeamFormClient';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function CreateTeamPage() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect('/login?redirect=/register-team/create');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .single();

  const user = profile || { email: authData.user.email, role: 'PLAYER' };

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-black">
      <Navbar user={user} />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <CreateTeamFormClient user={user} />
      </main>
    </div>
  );
}
