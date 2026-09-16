'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
  Target, 
  MapPin, 
  Trophy,
  ShieldCheck,
  CheckCircle2,
  ScrollText
} from 'lucide-react';

const adminNavItems = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Teams', href: '/admin/teams', icon: Users },
  { name: 'Challenges', href: '/admin/challenges', icon: Target },
  { name: 'Checkpoints', href: '/admin/checkpoints', icon: MapPin },
  { name: 'Verification', href: '/admin/verify', icon: CheckCircle2 },
  { name: 'Leaderboard', href: '/admin/leaderboard', icon: Trophy },
  { name: 'Audit Logs', href: '/admin/logs', icon: ScrollText },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full md:w-64 shrink-0 rounded-2xl border border-purple-500/20 bg-gray-950/70 p-4 backdrop-blur-xl shadow-xl shadow-purple-950/20">
      <div className="mb-4 flex items-center justify-between px-3 py-2 border-b border-purple-500/20 pb-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-purple-400">
            Admin Command Center
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">Organizer Control Portal</p>
        </div>
        <ShieldCheck className="h-5 w-5 text-purple-400 shrink-0" />
      </div>

      <nav className="space-y-1.5">
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all outline-none focus:outline-none focus:ring-0 select-none ${
                isActive
                  ? 'bg-gradient-to-r from-purple-600/30 to-purple-600/10 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/10'
                  : 'border border-transparent text-gray-400 hover:bg-gray-900/60 hover:text-gray-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-purple-400' : 'text-gray-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
