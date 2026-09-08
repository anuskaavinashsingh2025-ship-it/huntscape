import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { 
  Users, 
  MapPin, 
  Target, 
  Key, 
  Trophy, 
  ChevronRight, 
  ShieldAlert, 
  Compass, 
  Sparkles, 
  ShieldAlert as AlertTriangle, 
  Clock, 
  Flag,
  HelpCircle,
  Mail,
  UserCheck
} from 'lucide-react';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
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
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        user = profile || { email: data.user.email, role: 'PLAYER' };
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-gray-950">
      <Navbar user={user} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-24">
        
        {/* HERO SECTION */}
        <section className="relative overflow-hidden rounded-3xl border border-cyan-500/10 bg-slate-950/60 p-8 sm:p-12 md:p-16 backdrop-blur-xl shadow-2xl flex flex-col lg:flex-row items-center gap-12">
          {/* Cyan Glow behind */}
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-96 h-96 bg-magenta-dim/30 rounded-full blur-3xl pointer-events-none" />

          {/* Left Hero Content */}
          <div className="relative z-10 flex-1 max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-black uppercase tracking-widest text-cyan">
              <Sparkles className="h-3.5 w-3.5" />
              <span>The WhiteHat's Club Presents</span>
            </div>

            <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white leading-tight">
              HUNT<span className="text-cyan glow-text-cyan">SCAPE</span>
            </h1>
            
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-black tracking-wider text-magenta uppercase">
                THE MAP IS LYING.
              </h2>
              <h2 className="text-xl sm:text-2xl font-black tracking-wider text-white uppercase">
                THE ADVENTURE IS REAL.
              </h2>
            </div>

            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              Six anomalies. Six locations. Six challenges.<br />
              Piece together the fragments and unlock the final escape. 
              The ultimate campus mystery hunt is about to begin.
            </p>

            <div className="flex flex-wrap gap-4 pt-4">
              <Link
                href="/register-team"
                className="flex items-center gap-2 rounded-xl bg-cyan hover:bg-cyan/95 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-cyan-glow hover:scale-[1.02] transition-all"
              >
                Register Team
                <ChevronRight className="h-4 w-4 stroke-[3]" />
              </Link>
              <Link
                href="#about"
                className="flex items-center gap-2 rounded-xl border border-gray-800 bg-gray-900/60 hover:bg-gray-800 px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-gray-300 transition-all"
              >
                Event Details
              </Link>
            </div>
          </div>

          {/* Right Hero Image / Artwork */}
          <div className="relative z-10 flex-shrink-0 w-full lg:w-[420px] h-[340px] rounded-2xl overflow-hidden border border-cyan-500/25 bg-slate-900/40 p-2 flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.15)] group">
            {/* Hologram scanline */}
            <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/10 via-transparent to-cyan-500/10 pointer-events-none z-20 animate-pulse" />
            <img 
              src="/branding/hero_illustration.png" 
              alt="HUNTSCAPE Mystery Cyber Detective" 
              className="w-full h-full object-cover rounded-xl opacity-90 group-hover:scale-[1.02] group-hover:opacity-100 transition-all duration-500"
            />
          </div>
        </section>

        {/* EVENT SNAPSHOT SECTION */}
        <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="glass-panel rounded-2xl p-5 border border-cyan-500/10 hover:border-cyan-500/30 transition-all flex flex-col items-center text-center space-y-2">
            <Users className="h-6 w-6 text-cyan" />
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Team Size</div>
            <div className="text-sm font-black text-white">2 – 4 Members</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-cyan-500/10 hover:border-cyan-500/30 transition-all flex flex-col items-center text-center space-y-2">
            <MapPin className="h-6 w-6 text-magenta" />
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Checkpoints</div>
            <div className="text-sm font-black text-white">6 Locations</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-cyan-500/10 hover:border-cyan-500/30 transition-all flex flex-col items-center text-center space-y-2">
            <Target className="h-6 w-6 text-cyan" />
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Challenges</div>
            <div className="text-sm font-black text-white">6 Missions</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-cyan-500/10 hover:border-cyan-500/30 transition-all flex flex-col items-center text-center space-y-2">
            <Key className="h-6 w-6 text-magenta" />
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Final Goal</div>
            <div className="text-sm font-black text-white">Escape Room</div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-cyan-500/10 hover:border-cyan-500/30 transition-all col-span-2 md:col-span-1 flex flex-col items-center text-center space-y-2">
            <Trophy className="h-6 w-6 text-amber" />
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Compete</div>
            <div className="text-sm font-black text-white">Leaderboard</div>
          </div>
        </section>

        {/* ABOUT SECTION */}
        <section id="about" className="glass-panel rounded-3xl p-8 sm:p-12 border border-cyan-500/10 space-y-6 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-24 h-24 bg-magenta/5 rounded-full blur-xl" />
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-wider text-white">
            About the <span className="text-cyan">Investigation</span>
          </h2>
          <p className="text-gray-400 text-sm sm:text-base leading-relaxed max-w-4xl">
            HUNTSCAPE is a premier campus adventure designed to push your detective and analytical skills to their limits. 
            Organized by <strong>The WhiteHat's Club</strong>, this event blends physical exploration with digital code-breaking. 
            Teams must analyze a corrupted campus map, navigate to coordinates to uncover hidden secrets, and unlock clues server-side.
          </p>
          <p className="text-gray-400 text-sm sm:text-base leading-relaxed max-w-4xl">
            This is not a simple trivia hunt. It requires teamwork, cryptography, critical thinking, and physical agility. 
            Your team must locate physical QR codes, obtain validation codes from active game inspectors, and race to open the final vault.
          </p>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section id="how-it-works" className="space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-black uppercase tracking-widest text-white">
              HOW IT <span className="text-cyan">WORKS</span>
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm max-w-xl mx-auto">
              Follow the operations sequence to uncover anomalies, unlock challenges, and complete the escape.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">01</span>
              <div className="h-10 w-10 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Register</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Create a squad of 2–4 members, or join an existing team using a shared Team Code.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">02</span>
              <div className="h-10 w-10 rounded-lg bg-magenta/10 border border-magenta/20 flex items-center justify-center text-magenta">
                <Compass className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Investigate</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Study the provided digital map interface to find visual errors, distortions, or physical coordinates.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">03</span>
              <div className="h-10 w-10 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Hunt</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Physically locate the coordinates on campus. Anomaly submissions do not happen online—exploration is required.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">04</span>
              <div className="h-10 w-10 rounded-lg bg-magenta/10 border border-magenta/20 flex items-center justify-center text-magenta">
                <UserCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Verify</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                When you arrive at the spot, an event inspector will physically verify your find and authorize the database check.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">05</span>
              <div className="h-10 w-10 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan">
                <Target className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Solve</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Unlocking a checkpoint releases a puzzle. Access the assignment on your dashboard and submit the correct code.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-3 relative hover:border-cyan-500/30 transition-all">
              <span className="absolute top-4 right-4 text-xs font-mono text-cyan/40">06</span>
              <div className="h-10 w-10 rounded-lg bg-magenta/10 border border-magenta/20 flex items-center justify-center text-magenta">
                <Key className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white uppercase">Escape</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Unlock all 6 map anomalies to receive the vault fragments. Enter the final escape room to finish the clock.
              </p>
            </div>
          </div>
        </section>

        {/* EVENT DETAILS & RULES SECTION */}
        <section id="rules" className="space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-black uppercase tracking-widest text-white">
              RULES & <span className="text-cyan">INFORMATION</span>
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm max-w-xl mx-auto">
              Make sure you understand the guidelines before registration begins.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-4">
              <h3 className="text-lg font-bold text-white border-b border-gray-800 pb-2 flex items-center gap-2">
                <Users className="h-5 w-5 text-cyan" />
                Team Composition
              </h3>
              <ul className="space-y-2 text-xs text-gray-400 list-disc list-inside leading-relaxed">
                <li>Strict team size of <strong>2 to 4 members</strong>. Solo hunters or larger groups are blocked.</li>
                <li>One member must be designated as the <strong>Team Leader</strong>.</li>
                <li>Leaders generate the invite code; members join using that code.</li>
                <li>A player can only belong to <strong>one active team</strong>.</li>
              </ul>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-cyan-500/10 space-y-4">
              <h3 className="text-lg font-bold text-white border-b border-gray-800 pb-2 flex items-center gap-2">
                <Trophy className="h-5 w-5 text-magenta" />
                Hunt Scoring & Penalties
              </h3>
              <ul className="space-y-2 text-xs text-gray-400 list-disc list-inside leading-relaxed">
                <li>Points are awarded upon puzzle verification (Standard: <strong>100 points</strong> per challenge).</li>
                <li><strong>Hints Penalty</strong>: Unlocking a hint deducts points from the overall pool.</li>
                <li><strong>Incorrect Answers</strong>: Deducts points for wrong puzzle submissions.</li>
                <li>The leaderboard updates live dynamically.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer id="contact" className="border-t border-cyan-500/10 pt-12 pb-6 text-xs text-gray-500 space-y-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-lg bg-slate-900 border border-cyan-500/30 flex items-center justify-center text-cyan">
                  <Compass className="h-4 w-4" />
                </div>
                <span className="text-sm font-black tracking-widest text-white uppercase">HUNTSCAPE</span>
              </div>
              <p className="text-[11px] text-gray-400">
                Think. Explore. Solve. Escape.
              </p>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-gray-300">The WhiteHat's Club</div>
              <div className="text-[11px] flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-cyan" />
                contact@whitehatsclub.org
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center border-t border-gray-900 pt-6 gap-4">
            <div>&copy; {new Date().getFullYear()} HUNTSCAPE. All rights reserved.</div>
            <div className="flex gap-4">
              <a href="#" className="hover:text-cyan transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-cyan transition-colors">Terms of Service</a>
            </div>
          </div>
        </footer>

      </main>
    </div>
  );
}
