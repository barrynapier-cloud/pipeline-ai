import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Separator } from '../components/ui/separator';
import { toast } from 'sonner';
import { Settings as SettingsIcon, User, Bell, Sparkles, Trash2, Plus } from 'lucide-react';

export default function Settings() {
  const { API, user } = useApp();
  const [samples, setSamples] = useState([]);
  const [newSample, setNewSample] = useState('');
  const [newContext, setNewContext] = useState('');

  const fetchSamples = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/writing-samples`);
      const data = await res.json();
      setSamples(data.samples || []);
    } catch (e) { console.error(e); }
  }, [API]);

  useEffect(() => { fetchSamples(); }, [fetchSamples]);

  const handleAddSample = async () => {
    if (!newSample.trim()) return;
    try {
      await fetch(`${API}/api/writing-samples`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: newSample, context: newContext })
      });
      setNewSample('');
      setNewContext('');
      toast.success('Writing sample added');
      fetchSamples();
    } catch (e) {
      toast.error('Failed to add sample');
    }
  };

  return (
    <div data-testid="settings-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Settings</h1>
        <p className="text-sm text-white/50 mt-1">Profile, voice training, and preferences</p>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Profile */}
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 flex items-center gap-2">
            <User className="w-4 h-4" /> Profile
          </h3>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-white/50 mb-1 block">Name</label>
              <Input value={user?.name || ''} readOnly className="bg-black/20 border-white/10 text-white/60" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Email</label>
              <Input value={user?.email || ''} readOnly className="bg-black/20 border-white/10 text-white/60" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Role</label>
              <Badge variant="outline" className="border-cyan-400/30 text-cyan-400">{user?.role}</Badge>
            </div>
          </div>
        </div>

        {/* Voice Training */}
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-2 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" /> Voice Training
          </h3>
          <p className="text-xs text-white/40 mb-4">
            Add writing samples so the AI can match your communication style when drafting responses.
          </p>

          <div className="space-y-3 mb-4">
            {samples.map((s, i) => (
              <div key={s.id || i} className="glass rounded-lg p-3">
                <p className="text-sm text-white/70">{s.text}</p>
                {s.context && <p className="text-xs text-white/30 mt-1">Context: {s.context}</p>}
              </div>
            ))}
            {samples.length === 0 && (
              <p className="text-sm text-white/30 text-center py-4">No writing samples yet. Add some to train the AI.</p>
            )}
          </div>

          <Separator className="bg-white/8 mb-4" />

          <div className="space-y-2">
            <Textarea
              value={newSample}
              onChange={(e) => setNewSample(e.target.value)}
              placeholder="Paste a writing sample (e.g., an email you've sent to a prospect)..."
              rows={4}
              className="bg-black/20 border-white/10 text-white placeholder:text-white/30"
            />
            <Input
              value={newContext}
              onChange={(e) => setNewContext(e.target.value)}
              placeholder="Context (optional): e.g., 'Follow-up email after discovery call'"
              className="bg-black/20 border-white/10 text-white placeholder:text-white/30"
            />
            <Button onClick={handleAddSample} className="bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30 border border-cyan-400/20">
              <Plus className="w-4 h-4 mr-2" /> Add Writing Sample
            </Button>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Bell className="w-4 h-4" /> Notifications
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/80">New Lead Alerts</p>
                <p className="text-xs text-white/40">Get notified when new leads are created</p>
              </div>
              <Badge className="bg-green-400/20 text-green-400 border-green-400/30">On</Badge>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/80">Stage Changes</p>
                <p className="text-xs text-white/40">Notify when leads move between stages</p>
              </div>
              <Badge className="bg-green-400/20 text-green-400 border-green-400/30">On</Badge>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/80">Auto-Draft Replies</p>
                <p className="text-xs text-white/40">AI automatically drafts replies for new inquiries</p>
              </div>
              <Badge className="bg-green-400/20 text-green-400 border-green-400/30">On</Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
