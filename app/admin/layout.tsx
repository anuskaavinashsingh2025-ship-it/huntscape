import Navbar from '@/components/Navbar';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect('/login?redirect=/admin');
  }

  const [{ data: profile }, { data: adminRecord }] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle(),
    supabase
      .from('admin_users')
      .select('active')
      .eq('user_id', authData.user.id)
      .maybeSingle(),
  ]);

  const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);

  if (!isAdmin) {
    redirect('/dashboard?error=unauthorized_admin_access');
  }

  const user = profile || { email: authData.user.email, role: 'ADMIN' };

  // Reject unauthenticated access and redirect to login
  if (!user) {
    redirect('/login?redirect=/admin');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-purple-500 selection:text-white">
      <Navbar user={user} />

      <div className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-6">
        <AdminSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
