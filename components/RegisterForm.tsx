'use client';

import { signUpUser } from '@/lib/actions/auth';
import { validateRegistrationNumber } from '@/lib/validation';
import { useActionState, useState } from 'react';

export default function RegisterForm() {
    const [state, formAction, pending] = useActionState(signUpUser, undefined);
    const [regNum, setRegNum] = useState('');
    const [clientError, setClientError] = useState<string | null>(null);

    const handleRegNumChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value.toUpperCase();
        setRegNum(val);

        if (val.length > 0) {
            const check = validateRegistrationNumber(val);
            if (!check.isValid && val.length >= 9) {
                setClientError(check.error || 'Invalid format.');
            } else {
                setClientError(null);
            }
        } else {
            setClientError(null);
        }
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        const check = validateRegistrationNumber(regNum);
        if (!check.isValid) {
            e.preventDefault();
            setClientError(check.error || 'Please enter a valid registration number (e.g. 23BCT9832).');
            return;
        }
        setClientError(null);
    };

    return (
        <form action={formAction} onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Full Name
                </label>
                <input
                    type="text"
                    name="name"
                    required
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-cyan focus:outline-none focus:ring-1 focus:ring-cyan transition-all"
                />
            </div>

            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Registration Number / Student ID
                    </label>
                    <span className="text-[10px] font-mono text-cyan tracking-wider">Format: 23BCT9832</span>
                </div>
                <input
                    type="text"
                    name="registration_number"
                    required
                    maxLength={9}
                    value={regNum}
                    onChange={handleRegNumChange}
                    placeholder="23BCT9832"
                    className={`w-full rounded-xl border ${clientError ? 'border-red-500/80 focus:border-red-500' : 'border-gray-800 focus:border-cyan'} bg-gray-900/90 px-4 py-3 text-sm font-mono tracking-widest uppercase text-white placeholder-gray-600 focus:outline-none focus:ring-1 ${clientError ? 'focus:ring-red-500' : 'focus:ring-cyan'} transition-all`}
                />
                <p className="mt-1 text-[11px] text-gray-500">
                    2 digits year (21–26) + 3 letters branch + 4 digits ID
                </p>
                {clientError && (
                    <p className="mt-1.5 text-xs text-red-400">
                        {clientError}
                    </p>
                )}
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
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-cyan focus:outline-none focus:ring-1 focus:ring-cyan transition-all"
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
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-cyan focus:outline-none focus:ring-1 focus:ring-cyan transition-all"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Initial Account Role
                </label>
                <select
                    name="role"
                    defaultValue="PLAYER"
                    className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white focus:border-cyan focus:outline-none focus:ring-1 focus:ring-cyan transition-all"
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
                className="btn-cyber-primary w-full rounded-xl py-3.5 text-xs font-black uppercase tracking-wider transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
                {pending ? 'Creating account…' : 'Complete Registration'}
            </button>
        </form>
    );
}