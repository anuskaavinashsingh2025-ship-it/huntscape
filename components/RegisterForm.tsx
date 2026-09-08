'use client';

import { useActionState } from 'react';
import { signUpUser } from '@/lib/actions/auth';

export default function RegisterForm() {
    const [state, formAction, pending] = useActionState(signUpUser, undefined);

    return (
        <form action={formAction} className="space-y-4">
            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Full Name
                </label>
                <input
                    type="text"
                    name="name"
                    required
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Registration Number / Student ID
                </label>
                <input
                    type="text"
                    name="registration_number"
                    placeholder="REG-2026-001"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Email Address
                </label>
                <input
                    type="email"
                    name="email"
                    required
                    placeholder="alex@campus.edu"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Password
                </label>
                <input
                    type="password"
                    name="password"
                    required
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Initial Account Role
                </label>
                <select
                    name="role"
                    defaultValue="PLAYER"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                >
                    <option value="PLAYER">PLAYER (Student / Participant)</option>
                    <option value="ADMIN">ADMIN (Organizer Allowlist)</option>
                </select>
            </div>

            {state?.error && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                    {state.error}
                </p>
            )}

            <button
                type="submit"
                disabled={pending}
                className="w-full rounded-xl bg-purple-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-600/25 hover:bg-purple-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
                {pending ? 'Creating account…' : 'Complete Registration'}
            </button>
        </form>
    );
}