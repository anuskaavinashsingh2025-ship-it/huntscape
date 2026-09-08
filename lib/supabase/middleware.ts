import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const pathname = request.nextUrl.pathname;
  const isAuthRoute = pathname === '/login' || pathname === '/register';
  const isAdminRoute = pathname.startsWith('/admin');
  const isPlayerRoute = 
    pathname === '/dashboard' || 
    pathname === '/profile' || 
    pathname === '/team' || 
    pathname === '/progress' || 
    pathname === '/leaderboard' ||
    pathname === '/map' ||
    pathname === '/challenge' ||
    pathname.startsWith('/register-team');

  // If Supabase env vars are not set yet, fallback to cookie-based mock mode authentication
  if (!supabaseUrl || !supabaseAnonKey) {
    const demoCookie = request.cookies.get('huntscape_demo_user');
    let demoUser = null;
    if (demoCookie) {
      try {
        demoUser = JSON.parse(demoCookie.value);
      } catch {
        // ignore
      }
    }

    if (!demoUser && (isAdminRoute || isPlayerRoute)) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }

    if (demoUser) {
      const isAdmin = demoUser.role === 'ADMIN';

      if (isAdminRoute && !isAdmin) {
        const url = request.nextUrl.clone();
        url.pathname = '/dashboard';
        url.searchParams.set('error', 'unauthorized_admin_access');
        return NextResponse.redirect(url);
      }

      if (isPlayerRoute && isAdmin) {
        const url = request.nextUrl.clone();
        url.pathname = '/admin';
        return NextResponse.redirect(url);
      }

      if (isAuthRoute) {
        const url = request.nextUrl.clone();
        url.pathname = isAdmin ? '/admin' : '/dashboard';
        return NextResponse.redirect(url);
      }
    }

    return supabaseResponse;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && (isAdminRoute || isPlayerRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  if (user) {
    // Determine admin authorization server-side
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const { data: adminRecord } = await supabase
      .from('admin_users')
      .select('active')
      .eq('user_id', user.id)
      .single();

    const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);

    // Reject non-admin accessing /admin
    if (isAdminRoute && !isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      url.searchParams.set('error', 'unauthorized_admin_access');
      return NextResponse.redirect(url);
    }

    // Redirect logged in admin away from player routes
    if (isPlayerRoute && isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin';
      return NextResponse.redirect(url);
    }

    // Redirect logged in user away from auth pages
    if (isAuthRoute) {
      const url = request.nextUrl.clone();
      url.pathname = isAdmin ? '/admin' : '/dashboard';
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
