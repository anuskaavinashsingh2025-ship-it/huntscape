'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  MapPin, 
  Target, 
  Users, 
  Plus, 
  Edit2, 
  Check, 
  Eye, 
  EyeOff, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  AlertCircle, 
  Sparkles,
  Loader
} from 'lucide-react';
import { saveCheckpointAction, verifyTeamCheckpointAction } from '@/lib/actions/checkpoint';

// Cipher categories a place can be scoped to — mirrors the seeded question pool.
const QUESTION_TYPES = ['Polybius', 'Base64', 'ASCII', 'Morse', 'Pictogram', 'GEO'];

interface Checkpoint {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  distortion_description?: string;
  challenge_id?: string | null;
  question_type?: string | null;
  display_order: number;
  active: boolean;
}

interface Challenge {
  id: string;
  title: string;
  points: number;
}

interface Team {
  id: string;
  team_name: string;
  team_code: string;
  status: string;
  current_checkpoint_id?: string | null;
}

interface AdminCheckpointsControlClientProps {
  initialCheckpoints: Checkpoint[];
  challenges: Challenge[];
  teams: Team[];
}

export default function AdminCheckpointsControlClient({
  initialCheckpoints,
  challenges,
  teams,
}: AdminCheckpointsControlClientProps) {
  const router = useRouter();
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(initialCheckpoints);
  
  // Verification form state
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedCheckpointId, setSelectedCheckpointId] = useState('');
  const [verifError, setVerifError] = useState<string | null>(null);
  const [verifSuccess, setVerifSuccess] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Checkpoint Form state (Creating/Editing)
  const [isEditing, setIsEditing] = useState(false);
  const [id, setId] = useState<string | undefined>(undefined);
  const [label, setLabel] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [distortionDescription, setDistortionDescription] = useState('');
  const [linkedChallengeId, setLinkedChallengeId] = useState('');
  const [questionType, setQuestionType] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [active, setActive] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeamId || !selectedCheckpointId) {
      setVerifError('Please select both a team and a checkpoint.');
      return;
    }

    setVerifError(null);
    setVerifSuccess(null);
    setIsVerifying(true);

    try {
      const res = await verifyTeamCheckpointAction(selectedTeamId, selectedCheckpointId);
      if (res.success) {
        const teamName = teams.find(t => t.id === selectedTeamId)?.team_name || 'Team';
        const checkpointName = checkpoints.find(c => c.id === selectedCheckpointId)?.label || 'Checkpoint';
        setVerifSuccess(`Successfully verified ${teamName} at ${checkpointName}. Link dispatched.`);
        setSelectedTeamId('');
        setSelectedCheckpointId('');
        router.refresh();
      } else {
        setVerifError(res.error || 'Failed to verify checkpoint.');
      }
    } catch (err: any) {
      setVerifError('Verification failure: ' + err.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const startEdit = (cp: Checkpoint) => {
    setIsEditing(true);
    setId(cp.id);
    setLabel(cp.label);
    setLatitude(cp.latitude.toString());
    setLongitude(cp.longitude.toString());
    setDistortionDescription(cp.distortion_description || '');
    setLinkedChallengeId(cp.challenge_id || '');
    setQuestionType(cp.question_type || '');
    setDisplayOrder(cp.display_order.toString());
    setActive(cp.active);
    setFormError(null);
    setFormSuccess(null);
  };

  const startCreate = () => {
    setIsEditing(true);
    setId(undefined);
    setLabel('');
    setLatitude('');
    setLongitude('');
    setDistortionDescription('');
    setLinkedChallengeId('');
    setQuestionType('');
    setDisplayOrder((checkpoints.length + 1).toString());
    setActive(true);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label || !latitude || !longitude) {
      setFormError('Label, Latitude, and Longitude are required.');
      return;
    }

    setFormError(null);
    setFormSuccess(null);
    setIsSubmittingForm(true);

    const payload = {
      id,
      label,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      distortion_description: distortionDescription || undefined,
      challenge_id: linkedChallengeId || null,
      question_type: questionType || null,
      display_order: parseInt(displayOrder) || 0,
      active
    };

    try {
      const res = await saveCheckpointAction(payload);
      if (res.success) {
        setFormSuccess(id ? 'Checkpoint updated successfully.' : 'Checkpoint created successfully.');
        setIsEditing(false);
        // Refresh checkpoint list
        const updatedCheckpointsRes = await fetch('/api/checkpoints/admin-refresh').then(r => r.json()).catch(() => null);
        if (updatedCheckpointsRes && updatedCheckpointsRes.success) {
          setCheckpoints(updatedCheckpointsRes.checkpoints);
        } else {
          // Fallback simple reload
          window.location.reload();
        }
      } else {
        setFormError(res.error || 'Failed to save checkpoint.');
      }
    } catch (err: any) {
      setFormError('Save failure: ' + err.message);
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const toggleCheckpointActive = async (cp: Checkpoint) => {
    try {
      const res = await saveCheckpointAction({
        ...cp,
        active: !cp.active
      });
      if (res.success) {
        // Toggle local state to keep UX snappy
        setCheckpoints(checkpoints.map(c => c.id === cp.id ? { ...c, active: !c.active } : c));
        router.refresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      
      {/* LEFT COLUMN: CHECKPOINTS CRUD & EDITOR */}
      <div className="xl:col-span-2 space-y-6">
        
        {/* Editor Form Modal Panel */}
        {isEditing && (
          <form onSubmit={handleFormSubmit} className="glass-card-admin rounded-2xl p-6 border border-purple-500/30 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
                {id ? 'Modify Checkpoint Parameter' : 'Register New Checkpoint'}
              </span>
              <button 
                type="button" 
                onClick={() => setIsEditing(false)}
                className="text-gray-500 hover:text-gray-300 text-xs uppercase"
              >
                Cancel
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-450">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Location Label
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. SJT Ground Floor"
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  required
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  placeholder="e.g. 1"
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Latitude Decimal
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 12.97100"
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Longitude Decimal
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 79.16370"
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Anomaly Distortion Description (Visible to players)
                </label>
                <textarea
                  value={distortionDescription}
                  onChange={(e) => setDistortionDescription(e.target.value)}
                  placeholder="Explain the anomaly distortion (e.g. localized time dilation, magnetic distortions...)"
                  rows={2}
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Linked Challenge (Unlocks on arrival)
                </label>
                <select
                  value={linkedChallengeId}
                  onChange={(e) => setLinkedChallengeId(e.target.value)}
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                >
                  <option value="">No Challenge Linked (Passive point)</option>
                  {challenges.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.points} pts)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                  Question Type (dispensed at this place)
                </label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                >
                  <option value="">— Untyped (draws from full pool) —</option>
                  {QUESTION_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3 pt-4 sm:pt-6">
                <input
                  type="checkbox"
                  id="cp-active"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-gray-800 text-purple-600 focus:ring-purple-500 bg-gray-900"
                />
                <label htmlFor="cp-active" className="text-xs font-bold uppercase tracking-wider text-gray-300">
                  Active (Render on map)
                </label>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-2 text-xs font-bold text-gray-300"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSubmittingForm}
                className="rounded-xl bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isSubmittingForm ? <Loader className="h-3 w-3 animate-spin" /> : null}
                Save Checkpoint
              </button>
            </div>
          </form>
        )}

        {/* Checkpoint list */}
        <div className="glass-card-admin rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Configured Checkpoints</h3>
              <p className="text-gray-500 text-[11px]">List of all registered anomalies on the coordinate grid.</p>
            </div>
            
            {!isEditing && (
              <button
                onClick={startCreate}
                className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/10 px-3.5 py-1.5 text-xs font-bold text-purple-300 hover:bg-purple-500/25 transition-all"
              >
                <Plus className="h-4 w-4" /> Add Checkpoint
              </button>
            )}
          </div>

          <div className="space-y-3">
            {checkpoints.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <MapPin className="h-8 w-8 mx-auto text-gray-700 mb-2" />
                <p className="text-xs">No checkpoints configured.</p>
              </div>
            ) : (
              checkpoints.map((cp) => {
                const linkedChallenge = challenges.find(c => c.id === cp.challenge_id);
                return (
                  <div 
                    key={cp.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-gray-800 bg-gray-950/40 p-4 gap-4 hover:border-purple-500/20 transition-all"
                  >
                    <div className="space-y-1 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="h-5 w-5 rounded bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-[10px] text-purple-300 font-mono font-bold">
                          {cp.display_order}
                        </span>
                        <span className="font-bold text-xs text-white uppercase">
                          {cp.label}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                          cp.active 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-gray-800 text-gray-500 border border-gray-800/80'
                        }`}>
                          {cp.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      
                      <p className="text-[10px] text-gray-400 leading-normal italic">
                        "{cp.distortion_description || 'No description provided'}"
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[9px] text-gray-500 font-mono pt-1">
                        <span>Lat/Lng: {cp.latitude.toFixed(5)}, {cp.longitude.toFixed(5)}</span>
                        {linkedChallenge ? (
                          <span className="flex items-center gap-1 text-purple-400">
                            <Target className="h-3 w-3" />
                            Challenge: {linkedChallenge.title} (+{linkedChallenge.points} pts)
                          </span>
                        ) : (
                          <span className="text-gray-600">No Challenge Linked</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => toggleCheckpointActive(cp)}
                        className={`p-2 rounded-lg border transition-all ${
                          cp.active 
                            ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400 hover:bg-emerald-500/10' 
                            : 'border-gray-800 bg-gray-900 text-gray-500 hover:text-gray-400'
                        }`}
                        title={cp.active ? 'Deactivate Checkpoint' : 'Activate Checkpoint'}
                      >
                        {cp.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>

                      <button
                        onClick={() => startEdit(cp)}
                        className="p-2 rounded-lg border border-purple-500/20 bg-purple-500/5 text-purple-300 hover:bg-purple-500/10 transition-all"
                        title="Edit Checkpoint"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* RIGHT COLUMN: MANUAL TEAM VERIFICATION */}
      <div className="space-y-6">
        
        <form onSubmit={handleVerify} className="glass-card-admin rounded-2xl p-6 border border-purple-500/30 space-y-4 shadow-xl">
          <div className="space-y-1 border-b border-purple-500/20 pb-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-400" /> Physical Arrival Gate
            </h3>
            <p className="text-gray-400 text-[11px]">Enter arrival parameters when a team locates a marker.</p>
          </div>

          {verifError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{verifError}</span>
            </div>
          )}

          {verifSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-start gap-2">
              <Check className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{verifSuccess}</span>
            </div>
          )}

          {(() => {
            const selectedTeam = teams.find(t => t.id === selectedTeamId);
            const assignedCp = checkpoints.find(c => c.id === selectedTeam?.current_checkpoint_id);
            const isMismatch = !!(selectedCheckpointId && selectedTeam?.current_checkpoint_id && selectedCheckpointId !== selectedTeam.current_checkpoint_id);

            return (
              <>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1.5">
                      Target Team
                    </label>
                    <select
                      required
                      value={selectedTeamId}
                      onChange={(e) => {
                        const newTeamId = e.target.value;
                        setSelectedTeamId(newTeamId);
                        const t = teams.find(team => team.id === newTeamId);
                        if (t?.current_checkpoint_id) {
                          setSelectedCheckpointId(t.current_checkpoint_id);
                        } else {
                          setSelectedCheckpointId('');
                        }
                        setVerifError(null);
                        setVerifSuccess(null);
                      }}
                      className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2.5 text-xs text-white focus:border-purple-500 focus:outline-none"
                    >
                      <option value="">-- Select Active Squad --</option>
                      {teams.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.team_name} [{t.team_code}]
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Assigned Target Waypoint Notice */}
                  {selectedTeam && assignedCp && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium">
                        <MapPin className="h-3.5 w-3.5 text-amber-400" />
                        <span>Assigned Target: <strong>{assignedCp.label}</strong></span>
                      </span>
                      <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Target Waypoint
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1.5">
                      Checkpoint / Marker
                    </label>
                    <select
                      required
                      value={selectedCheckpointId}
                      onChange={(e) => {
                        setSelectedCheckpointId(e.target.value);
                        setVerifError(null);
                        setVerifSuccess(null);
                      }}
                      className={`w-full rounded-xl border px-3 py-2.5 text-xs text-white focus:outline-none ${
                        isMismatch 
                          ? 'border-red-500 bg-red-950/20 text-red-200' 
                          : 'border-gray-800 bg-gray-900 focus:border-purple-500'
                      }`}
                    >
                      <option value="">-- Select Verified Marker --</option>
                      {checkpoints.filter(c => c.active).map(c => {
                        const isAssigned = c.id === selectedTeam?.current_checkpoint_id;
                        return (
                          <option key={c.id} value={c.id}>
                            {c.label} {isAssigned ? '★ [CURRENT ASSIGNED TARGET]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Mismatch error banner */}
                  {isMismatch && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Target Waypoint Mismatch:</strong> Squad is assigned to <strong>{assignedCp?.label}</strong>. You cannot approve arrival at <strong>{checkpoints.find(c => c.id === selectedCheckpointId)?.label}</strong>. Squads must report to their assigned coordinates.
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isVerifying || !selectedTeamId || !selectedCheckpointId || isMismatch}
                  className="w-full rounded-xl bg-purple-600 py-3.5 text-xs font-bold text-white shadow-lg hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isVerifying ? (
                    <>
                      <Loader className="h-4 w-4 animate-spin" /> Verifying...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" /> Confirm Physical Verification
                    </>
                  )}
                </button>
              </>
            );
          })()}
        </form>

      </div>

    </div>
  );
}
