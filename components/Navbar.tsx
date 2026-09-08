'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Shield, Compass, LogOut, User, LayoutDashboard, Flag, Menu, X } from 'lucide-react';
import { signOut } from '@/lib/actions/auth';

interface NavbarProps {
  user?: {
    name?: string;
    email?: string;
    role?: 'PLAYER' | 'ADMIN';
  } | null;
}

export default function Navbar({ user }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-cyan-500/10 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        
        {/* Brand Logo & Wordmark */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 border border-cyan-500/30 shadow-[0_0_15px_rgba(0,240,255,0.15)] group-hover:border-cyan-500 group-hover:scale-105 transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" className="h-6 w-6 text-cyan-400">
              <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="50" cy="50" r="41" fill="#050811" />
              {/* Fedora hat */}
              <path d="M25 45 C35 28, 65 28, 75 45 Z" fill="currentColor" />
              <rect x="20" y="43" width="60" height="3" rx="1.5" fill="currentColor" />
              <rect x="28" y="39" width="44" height="4" fill="#ff007f" /> {/* Magenta ribbon */}
              {/* Collar & Coat */}
              <path d="M30 65 L50 82 L70 65 L75 58 L50 62 L25 58 Z" fill="currentColor" />
              {/* Glowing cyan eyes/glasses */}
              <ellipse cx="40" cy="52" rx="6" ry="2.5" fill="#00f0ff" />
              <ellipse cx="60" cy="52" rx="6" ry="2.5" fill="#00f0ff" />
              <line x1="46" y1="52" x2="54" y2="52" stroke="#00f0ff" strokeWidth="1.5" />
            </svg>
          </div>
          <div>
            <span className="text-lg font-black tracking-widest text-white glow-text-cyan">
              HUNTSCAPE
            </span>
            <div className="text-[9px] font-bold text-magenta uppercase tracking-wider -mt-1 block">
              The WhiteHat's Club
            </div>
          </div>
        </Link>

        {/* Center Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-gray-400">
          <Link href="/" className="hover:text-cyan-400 transition-colors">HOME</Link>
          <Link href="/#about" className="hover:text-cyan-400 transition-colors">ABOUT</Link>
          <Link href="/#how-it-works" className="hover:text-cyan-400 transition-colors">HOW IT WORKS</Link>
          <Link href="/#rules" className="hover:text-cyan-400 transition-colors">RULES</Link>
          <Link href="/leaderboard" className="hover:text-cyan-400 transition-colors">LEADERBOARD</Link>
          <Link href="/#contact" className="hover:text-cyan-400 transition-colors">CONTACT</Link>
        </nav>

        {/* Right Desktop CTA / User Profile */}
        <div className="hidden md:flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-3">
              {/* Role badge */}
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                user.role === 'ADMIN'
                  ? 'bg-magenta-dim text-magenta border border-magenta-glow'
                  : 'bg-cyan-dim text-cyan border border-cyan-glow'
              }`}>
                {user.role === 'ADMIN' ? (
                  <>
                    <Shield className="h-3 w-3" /> ADMIN
                  </>
                ) : (
                  <>
                    <Flag className="h-3 w-3" /> PLAYER
                  </>
                )}
              </span>

              {/* Conditionally show admin portal link */}
              {user.role === 'ADMIN' && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-magenta border border-magenta/30 hover:border-magenta hover:bg-magenta/10 px-3.5 py-1.5 rounded-xl transition-all"
                >
                  Admin Portal
                </Link>
              )}

              <Link
                href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan border border-cyan/30 hover:border-cyan hover:bg-cyan/10 px-3.5 py-1.5 rounded-xl transition-all"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>

              <Link
                href="/profile"
                className="flex items-center gap-1 text-xs font-semibold text-gray-300 hover:text-white transition-colors"
                title="View Profile"
              >
                <User className="h-4 w-4 text-gray-500" />
                <span className="hidden lg:inline">{user.name || user.email}</span>
              </Link>

              <form action={signOut}>
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded-lg border border-gray-800 bg-gray-900/80 px-2.5 py-1.5 text-[10px] font-bold text-gray-400 hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400 transition-all cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </form>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white transition-colors"
              >
                LOGIN
              </Link>
              <Link
                href="/register-team"
                className="rounded-xl border border-cyan bg-cyan/10 hover:bg-cyan hover:text-slate-950 px-4 py-2 text-xs font-bold uppercase tracking-widest text-cyan shadow-[0_0_15px_rgba(0,240,255,0.2)] hover:shadow-[0_0_25px_rgba(0,240,255,0.4)] transition-all"
              >
                REGISTER TEAM
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <div className="flex md:hidden items-center">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="text-gray-400 hover:text-white p-2 focus:outline-none"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile drop-down Menu */}
      {isOpen && (
        <div className="md:hidden border-t border-cyan-500/10 bg-slate-950 px-4 py-4 space-y-3 font-semibold uppercase tracking-wider text-xs text-gray-400">
          <Link href="/" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>HOME</Link>
          <Link href="/#about" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>ABOUT</Link>
          <Link href="/#how-it-works" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>HOW IT WORKS</Link>
          <Link href="/#rules" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>RULES</Link>
          <Link href="/leaderboard" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>LEADERBOARD</Link>
          <Link href="/#contact" className="block py-2 hover:text-cyan" onClick={() => setIsOpen(false)}>CONTACT</Link>

          <div className="border-t border-gray-800 pt-3">
            {user ? (
              <div className="space-y-3">
                <div className="text-[10px] text-gray-400 font-mono tracking-normal block truncate">
                  Logged in as: {user.name || user.email}
                </div>
                {user.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    className="block text-center rounded-xl border border-magenta bg-magenta/10 py-2.5 text-magenta font-bold"
                    onClick={() => setIsOpen(false)}
                  >
                    Admin Portal
                  </Link>
                )}
                <Link
                  href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                  className="block text-center rounded-xl border border-cyan bg-cyan/10 py-2.5 text-cyan font-bold"
                  onClick={() => setIsOpen(false)}
                >
                  Dashboard
                </Link>
                <form action={signOut} className="w-full">
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-gray-800 bg-gray-900 py-2.5 text-gray-300 font-bold"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  href="/login"
                  className="block text-center rounded-xl bg-gray-900 border border-gray-800 py-2.5 text-white font-bold"
                  onClick={() => setIsOpen(false)}
                >
                  LOGIN
                </Link>
                <Link
                  href="/register-team"
                  className="block text-center rounded-xl bg-cyan text-slate-950 py-2.5 font-bold tracking-widest shadow-md shadow-cyan/20"
                  onClick={() => setIsOpen(false)}
                >
                  REGISTER TEAM
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
