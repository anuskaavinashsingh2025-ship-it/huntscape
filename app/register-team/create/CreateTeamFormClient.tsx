'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  User, 
  ArrowRight, 
  Copy, 
  Check, 
  Send, 
  MessageSquare, 
  Mail, 
  Compass, 
  ArrowLeft,
  Sparkles,
  X
} from 'lucide-react';
import { createTeamAction } from '@/lib/actions/team';

interface CreateTeamFormClientProps {
  user: {
    name?: string;
    registration_number?: string | null;
  };
}

export default function CreateTeamFormClient({ user }: CreateTeamFormClientProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [teamName, setTeamName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [generatedTeam, setGeneratedTeam] = useState<any>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleClose = () => {
    if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer.includes(window.location.host)) {
      router.back();
    } else {
      router.push('/register-team');
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName || teamName.trim().length < 3) {
      setError('Team name must be at least 3 characters.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const res = await createTeamAction(teamName);
      if (res.success && res.team) {
        setGeneratedTeam(res.team);
        setStep(2);
      } else {
        setError(res.error || 'Failed to create team. Unknown database error.');
      }
    } catch (err: any) {
      setError('An error occurred during submission: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getInviteLink = () => {
    if (!generatedTeam) return '';
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/register-team/join?code=${generatedTeam.team_code}`;
  };

  const copyCodeToClipboard = () => {
    if (!generatedTeam) return;
    navigator.clipboard.writeText(generatedTeam.team_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyLinkToClipboard = () => {
    const inviteLink = getInviteLink();
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Social sharing helpers
  const shareWhatsApp = () => {
    if (!generatedTeam) return;
    const text = `Join my squad "${generatedTeam.team_name}" for HUNTSCAPE Campus Treasure Hunt! Enter my team code: ${generatedTeam.team_code} or click here: ${getInviteLink()}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareTelegram = () => {
    if (!generatedTeam) return;
    const text = `Join my squad "${generatedTeam.team_name}" for HUNTSCAPE! Code: ${generatedTeam.team_code}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(getInviteLink())}&text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareEmail = () => {
    if (!generatedTeam) return;
    const subject = `Enlist in my HUNTSCAPE Squad: ${generatedTeam.team_name}`;
    const body = `Hey,\n\nJoin my squad for the HUNTSCAPE Campus Treasure Hunt!\n\nTeam Name: ${generatedTeam.team_name}\nTeam Code: ${generatedTeam.team_code}\n\nClick the link to join directly: ${getInviteLink()}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
  };

  return (
    <div className="space-y-6">
      
      {/* Progress Tracker */}
      <div className="flex items-center justify-between px-2 text-[10px] font-black uppercase tracking-wider text-gray-500 mb-2">
        <div className={`flex items-center gap-1.5 ${step === 1 ? 'text-cyan glow-text-cyan' : 'text-gray-400'}`}>
          <span className="h-4 w-4 rounded-full border border-current flex items-center justify-center font-mono">1</span>
          Team details
        </div>
        <div className="h-px bg-gray-800 flex-1 mx-4" />
        <div className={`flex items-center gap-1.5 ${step === 2 ? 'text-cyan glow-text-cyan' : 'text-gray-500'}`}>
          <span className="h-4 w-4 rounded-full border border-current flex items-center justify-center font-mono">2</span>
          Share code
        </div>
      </div>

      {step === 1 ? (
        <form onSubmit={handleContinue} className="glass-panel rounded-3xl p-8 border border-cyan-500/10 space-y-6 shadow-xl relative overflow-hidden">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close create team prompt"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-cyan/5 rounded-full blur-xl pointer-events-none" />
          
          {/* Header */}
          <div className="space-y-1 pr-10">
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              Create Your Crew
            </h2>
            <p className="text-gray-400 text-xs">
              Every hunt needs a crew. Specify your team metadata below.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400">
              {error}
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-cyan mb-1.5">
                Team Name
              </label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Enter squad name (e.g. CODEBREAKERS)"
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-600 focus:border-cyan focus:outline-none focus:ring-1 focus:ring-cyan transition-all"
              />
            </div>

            <div className="border-t border-gray-800/80 pt-4 space-y-3">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Team Leader Identity
              </span>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-gray-800/60 bg-gray-950/60 p-3">
                  <span className="text-[10px] text-gray-500 block">Full Name</span>
                  <span className="font-bold text-gray-300 block truncate mt-0.5">{user.name || 'Anonymous Leader'}</span>
                </div>
                
                <div className="rounded-xl border border-gray-800/60 bg-gray-950/60 p-3">
                  <span className="text-[10px] text-gray-500 block">Registration Number</span>
                  <span className="font-bold text-gray-300 block truncate mt-0.5">{user.registration_number || 'UNASSIGNED'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="btn-cyber-outline w-1/3 rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-cyber-primary flex-1 rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span className="animate-pulse">Accessing database...</span>
              ) : (
                <>
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="glass-panel rounded-3xl p-8 border border-cyan-500/10 space-y-6 shadow-xl relative overflow-hidden">
          <button
            type="button"
            onClick={() => router.push('/team')}
            aria-label="Close"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-magenta/5 rounded-full blur-xl pointer-events-none" />

          {/* Success Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan mb-2">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              Team Created!
            </h2>
            <p className="text-[11px] text-magenta font-bold uppercase tracking-wider">
              {generatedTeam?.team_name}
            </p>
          </div>

          {/* Generated Code Display */}
          <div className="rounded-2xl border border-cyan-500/20 bg-slate-950/80 p-5 text-center space-y-2">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
              Unique Team Code
            </span>
            <div className="text-3xl font-black text-cyan tracking-widest font-mono glow-text-cyan py-2 selection:bg-transparent">
              {generatedTeam?.team_code}
            </div>
            <p className="text-[10px] text-gray-400 max-w-xs mx-auto leading-relaxed">
              Share this code with your teammates. They will enter it to automatically join your crew.
            </p>
          </div>

          {/* Copy and Actions */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              onClick={copyCodeToClipboard}
              className="flex items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-gray-900/80 hover:bg-cyan-500/15 hover:border-cyan-500/60 px-4 py-3 font-semibold text-gray-200 transition-all cursor-pointer"
            >
              {copiedCode ? <Check className="h-4 w-4 text-cyan" /> : <Copy className="h-4 w-4 text-gray-400" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>

            <button
              onClick={copyLinkToClipboard}
              className="flex items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-gray-900/80 hover:bg-cyan-500/15 hover:border-cyan-500/60 px-4 py-3 font-semibold text-gray-200 transition-all cursor-pointer"
            >
              {copiedLink ? <Check className="h-4 w-4 text-cyan" /> : <Copy className="h-4 w-4 text-gray-400" />}
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </button>
          </div>

          {/* Social Share Grid */}
          <div className="border-t border-gray-800/80 pt-4 space-y-3">
            <span className="block text-center text-[9px] font-bold uppercase tracking-widest text-gray-500">
              Share with your squad
            </span>
            
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={shareWhatsApp}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-green-500/10 border border-green-500/20 hover:border-green-500/50 text-green-400 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                WhatsApp
              </button>
              
              <button
                onClick={shareTelegram}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-500/10 border border-blue-500/20 hover:border-blue-500/50 text-blue-400 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Telegram
              </button>
              
              <button
                onClick={shareEmail}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-gray-500/15 border border-gray-500/30 hover:border-gray-500 text-gray-300 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </button>
            </div>
          </div>

          <button
            onClick={() => router.push('/team')}
            className="btn-cyber-primary w-full text-center rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Go to Team Page
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
