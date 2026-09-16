'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, Trophy, User, Activity, Map, Target, Compass } from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Team', href: '/team', icon: Users },
  { name: 'Map', href: '/map', icon: Map },
  { name: 'Challenge', href: '/challenge', icon: Target },
  { name: 'Progress', href: '/progress', icon: Activity },
  { name: 'Leaderboard', href: '/leaderboard', icon: Trophy },
  { name: 'Profile', href: '/profile', icon: User },
];

export default function PlayerSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full md:w-64 shrink-0 rounded-2xl border border-cyan-500/20 bg-gray-950/70 p-4 backdrop-blur-xl shadow-xl shadow-cyan-950/20">
      <div className="mb-4 flex items-center justify-between px-3 py-2 border-b border-cyan-500/20 pb-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
            Player Field Portal
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">Hunt Operative System</p>
        </div>
        <Compass className="h-5 w-5 text-cyan-400 shrink-0" />
      </div>

      <nav className="space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all outline-none focus:outline-none focus:ring-0 select-none ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-600/30 to-cyan-600/10 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10'
                  : 'border border-transparent text-gray-400 hover:bg-gray-900/60 hover:text-gray-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-cyan-400' : 'text-gray-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
