import Navbar from '@/components/Navbar';
import CreateTeamFormClient from './CreateTeamFormClient';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUserProfile } from '@/lib/supabase/profile';

export default async function CreateTeamPage() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect('/login?redirect=/register-team/create');
  }

  const user = await getOrCreateUserProfile(authData.user);

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-black">
      <Navbar user={user} />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <CreateTeamFormClient user={user} />
      </main>
    </div>
  );
}
