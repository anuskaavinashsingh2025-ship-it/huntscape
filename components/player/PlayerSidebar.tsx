'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, Trophy, User, Activity, Map, Target } from 'lucide-react';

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
    <aside className="w-full md:w-64 shrink-0 rounded-2xl border border-gray-800/80 bg-gray-900/40 p-4 backdrop-blur-xl">
      <div className="mb-4 px-3 py-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Player Portal
        </h2>
      </div>

      <nav className="space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all outline-none focus:outline-none focus:ring-0 select-none ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan border border-cyan-500/30 shadow-md shadow-cyan-500/10'
                  : 'border border-transparent text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-cyan' : 'text-gray-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
