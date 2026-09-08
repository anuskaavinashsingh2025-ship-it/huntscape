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

      if (!data.user) {
        redirect('/login?redirect=/admin');
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      const { data: adminRecord } = await supabase
        .from('admin_users')
        .select('active')
        .eq('user_id', data.user.id)
        .single();

      const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);

      if (!isAdmin) {
        // SERVER-SIDE REJECTION OF NON-ADMIN USERS
        redirect('/dashboard?error=unauthorized_admin_access');
      }

      user = profile || { id: data.user.id, email: data.user.email, role: 'ADMIN' };
    }
  }

  // Double Check Demo mode role verification
  if (user && user.role !== 'ADMIN') {
    redirect('/dashboard?error=unauthorized_admin_access');
  }

  // Reject unauthenticated access and redirect to login
  if (!user) {
    redirect('/login?redirect=/admin');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-gray-100 selection:bg-purple-500 selection:text-gray-950">
      <Navbar user={user} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-8">
        <AdminSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
