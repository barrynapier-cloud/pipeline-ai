import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { Plus, GitBranch, Trash2, Edit, Clock, Mail, MessageSquare, Zap } from 'lucide-react';

export default function Sequences() {
  const { API, activeBrand } = useApp();
  const [sequences, setSequences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editSeq, setEditSeq] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', trigger_stage: '', steps: [], active: false });
  const [stepForm, setStepForm] = useState({ type: 'email', delay_days: 1, subject: '', body: '' });

  const fetchSequences = useCallback(async () => {
    try {
      const url = activeBrand ? `${API}/api/sequences?brand_id=${activeBrand.id}` : `${API}/api/sequences`;
      const res = await fetch(url);
      const data = await res.json();
      setSequences(data.sequences || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API, activeBrand]);

  useEffect(() => { fetchSequences(); }, [fetchSequences]);

  const handleSave = async () => {
    try {
      const body = { ...form, brand_id: activeBrand?.id || '' };
      const url = editSeq ? `${API}/api/sequences/${editSeq.id}` : `${API}/api/sequences`;
      const method = editSeq ? 'PUT' : 'POST';
      await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      toast.success(editSeq ? 'Sequence updated' : 'Sequence created');
      setEditOpen(false);
      setEditSeq(null);
      setForm({ name: '', description: '', trigger_stage: '', steps: [], active: false });
      fetchSequences();
    } catch (e) {
      toast.error('Failed to save');
    }
  };

  const handleAddStep = () => {
    setForm({ ...form, steps: [...form.steps, { ...stepForm, order: form.steps.length }] });
    setStepForm({ type: 'email', delay_days: 1, subject: '', body: '' });
  };

  const handleRemoveStep = (idx) => {
    setForm({ ...form, steps: form.steps.filter((_, i) => i !== idx) });
  };

  const handleEdit = (s) => {
    setEditSeq(s);
    setForm({ name: s.name, description: s.description || '', trigger_stage: s.trigger_stage || '', steps: s.steps || [], active: s.active });
    setEditOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this sequence?')) return;
    await fetch(`${API}/api/sequences/${id}`, { method: 'DELETE' });
    toast.success('Deleted');
    fetchSequences();
  };

  const handleToggleActive = async (seq) => {
    await fetch(`${API}/api/sequences/${seq.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !seq.active })
    });
    fetchSequences();
  };

  const stages = activeBrand?.pipeline_stages || [];

  return (
    <div data-testid="sequence-builder">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Sequences</h1>
          <p className="text-sm text-white/50 mt-1">Automated outreach sequences triggered by pipeline stages</p>
        </div>
        <Button
          onClick={() => { setEditSeq(null); setForm({ name: '', description: '', trigger_stage: '', steps: [], active: false }); setEditOpen(true); }}
          className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90"
        >
          <Plus className="w-4 h-4 mr-2" /> New Sequence
        </Button>
      </div>

      <div className="space-y-4">
        {sequences.map(seq => (
          <div key={seq.id} data-testid={`sequence-step-${seq.id}`} className="glass rounded-xl p-5 glass-hover transition-all duration-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <GitBranch className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="font-semibold text-white">{seq.name}</h3>
                  <p className="text-xs text-white/40">{seq.description}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-white/40">{seq.active ? 'Active' : 'Paused'}</span>
                  <Switch checked={seq.active} onCheckedChange={() => handleToggleActive(seq)} />
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleEdit(seq)} className="text-white/40 hover:text-cyan-400">
                  <Edit className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(seq.id)} className="text-white/40 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
            {seq.trigger_stage && (
              <Badge variant="outline" className="text-[10px] border-cyan-400/20 text-cyan-400 mb-3">
                Trigger: {seq.trigger_stage}
              </Badge>
            )}
            <div className="flex items-center gap-2">
              {seq.steps?.map((step, i) => (
                <React.Fragment key={i}>
                  <div className="glass rounded-lg p-2 px-3 text-xs flex items-center gap-1.5">
                    {step.type === 'email' ? <Mail className="w-3 h-3 text-blue-400" /> : <MessageSquare className="w-3 h-3 text-green-400" />}
                    <span className="text-white/60">Day {step.delay_days}</span>
                  </div>
                  {i < seq.steps.length - 1 && <div className="w-4 h-px bg-white/20" />}
                </React.Fragment>
              ))}
              {(!seq.steps || seq.steps.length === 0) && (
                <span className="text-xs text-white/30">No steps defined</span>
              )}
            </div>
          </div>
        ))}

        {sequences.length === 0 && !loading && (
          <div className="glass rounded-xl p-12 text-center">
            <GitBranch className="w-12 h-12 text-white/20 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white/50">No sequences yet</h3>
            <p className="text-sm text-white/30 mt-1">Create automated outreach sequences</p>
          </div>
        )}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>{editSeq ? 'Edit' : 'Create'} Sequence</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            <div>
              <label className="text-xs text-white/50 mb-1 block">Name</label>
              <Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Trigger Stage</label>
              <Select value={form.trigger_stage} onValueChange={(v) => setForm({...form, trigger_stage: v})}>
                <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue placeholder="Select stage" /></SelectTrigger>
                <SelectContent className="bg-[#0A1020] border-white/10">
                  {stages.map(s => (
                    <SelectItem key={s.id} value={s.id} className="text-white/80">{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="pt-2">
              <p className="text-xs text-white/50 mb-2">Steps</p>
              {form.steps.map((step, idx) => (
                <div key={idx} className="glass rounded-lg p-3 mb-2 flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    {step.type === 'email' ? <Mail className="w-4 h-4 text-blue-400" /> : <MessageSquare className="w-4 h-4 text-green-400" />}
                    <span className="text-xs text-white/60">Day {step.delay_days}</span>
                  </div>
                  <span className="text-xs text-white/40 flex-1 truncate">{step.subject || step.body?.substring(0, 50)}</span>
                  <Button variant="ghost" size="icon" onClick={() => handleRemoveStep(idx)} className="w-6 h-6 text-white/30 hover:text-red-400">
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
              <div className="glass rounded-lg p-3 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <Select value={stepForm.type} onValueChange={(v) => setStepForm({...stepForm, type: v})}>
                    <SelectTrigger className="bg-black/20 border-white/10 text-white text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-[#0A1020] border-white/10">
                      <SelectItem value="email" className="text-white/80">Email</SelectItem>
                      <SelectItem value="sms" className="text-white/80">SMS</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input type="number" value={stepForm.delay_days} onChange={(e) => setStepForm({...stepForm, delay_days: parseInt(e.target.value) || 1})} placeholder="Days" className="bg-black/20 border-white/10 text-white text-xs" />
                  <Button onClick={handleAddStep} size="sm" className="bg-cyan-400/20 text-cyan-400">
                    <Plus className="w-4 h-4 mr-1" /> Add
                  </Button>
                </div>
                {stepForm.type === 'email' && (
                  <Input value={stepForm.subject} onChange={(e) => setStepForm({...stepForm, subject: e.target.value})} placeholder="Subject" className="bg-black/20 border-white/10 text-white text-xs" />
                )}
                <Textarea value={stepForm.body} onChange={(e) => setStepForm({...stepForm, body: e.target.value})} placeholder="Message content..." rows={3} className="bg-black/20 border-white/10 text-white text-xs" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button onClick={handleSave} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
