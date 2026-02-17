import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { ScrollArea } from '../components/ui/scroll-area';
import { Checkbox } from '../components/ui/checkbox';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Plus, Send, Mail, Users, BarChart3, Trash2, Eye, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export default function Campaigns() {
  const { API, activeBrand, brands } = useApp();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [form, setForm] = useState({ name: '', subject: '', body: '', type: 'campaign', brand_id: '' });
  const [filterStage, setFilterStage] = useState('all');
  const [sending, setSending] = useState(null);

  const fetchCampaigns = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/campaigns`);
      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API]);

  const fetchContacts = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (form.brand_id) params.set('brand_id', form.brand_id);
      if (filterStage !== 'all') params.set('stage', filterStage);
      const res = await fetch(`${API}/api/contacts?${params}`);
      const data = await res.json();
      setContacts(data.contacts || []);
    } catch (e) { console.error(e); }
  }, [API, form.brand_id, filterStage]);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);
  useEffect(() => { if (createOpen) fetchContacts(); }, [createOpen, fetchContacts]);

  const toggleContact = (id) => {
    setSelectedContacts(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };

  const selectAll = () => {
    const emailContacts = contacts.filter(c => c.email);
    if (selectedContacts.length === emailContacts.length) setSelectedContacts([]);
    else setSelectedContacts(emailContacts.map(c => c.id));
  };

  const handleCreate = async () => {
    if (!form.name || !form.subject || !form.body || selectedContacts.length === 0) {
      toast.error('Fill in all fields and select at least one contact');
      return;
    }
    try {
      const res = await fetch(`${API}/api/campaigns`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, recipient_ids: selectedContacts, brand_id: activeBrand?.id || '' })
      });
      if (res.ok) {
        toast.success('Campaign created!');
        setCreateOpen(false);
        setForm({ name: '', subject: '', body: '', type: 'campaign', brand_id: '' });
        setSelectedContacts([]);
        fetchCampaigns();
      }
    } catch (e) { toast.error('Failed to create'); }
  };

  const handleSend = async (campaignId) => {
    setSending(campaignId);
    try {
      const res = await fetch(`${API}/api/campaigns/${campaignId}/send`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        toast.success(`Campaign sent! ${data.stats.sent} delivered, ${data.stats.failed} failed`);
      } else {
        toast.error(data.detail || 'Send failed');
      }
      fetchCampaigns();
    } catch (e) { toast.error('Send failed'); }
    finally { setSending(null); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this campaign?')) return;
    await fetch(`${API}/api/campaigns/${id}`, { method: 'DELETE' });
    toast.success('Deleted'); fetchCampaigns();
  };

  const statusBadge = (status) => {
    const map = {
      draft: { color: 'border-white/15 text-white/40', icon: Clock },
      sending: { color: 'border-cyan-400/30 text-cyan-400', icon: Send },
      sent: { color: 'border-emerald-400/30 text-emerald-400', icon: CheckCircle },
      partial: { color: 'border-amber-400/30 text-amber-400', icon: AlertCircle },
      failed: { color: 'border-red-400/30 text-red-400', icon: XCircle }
    };
    const s = map[status] || map.draft;
    return <Badge variant="outline" className={`text-[10px] ${s.color}`}><s.icon className="w-3 h-3 mr-1" />{status}</Badge>;
  };

  const stages = activeBrand?.pipeline_stages || [];

  return (
    <div data-testid="campaigns-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Campaigns</h1>
          <p className="text-sm text-white/40 mt-1">Send email campaigns and one-off messages</p>
        </div>
        <Button onClick={() => { setCreateOpen(true); setForm({ ...form, brand_id: activeBrand?.id || '' }); }} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">
          <Plus className="w-4 h-4 mr-2" /> New Campaign
        </Button>
      </div>

      {/* Campaign List */}
      <div className="space-y-3">
        {campaigns.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass rounded-xl p-5 gradient-border">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-cyan-400/50" />
                <div>
                  <h3 className="font-semibold text-white text-sm">{c.name}</h3>
                  <p className="text-xs text-white/35">Subject: {c.subject}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {statusBadge(c.status)}
                <Badge variant="outline" className="text-[10px] border-white/8 text-white/30">{c.type}</Badge>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-white/30">
              <span className="tabular-nums"><Users className="w-3 h-3 inline mr-1" />{c.stats?.total || 0} recipients</span>
              <span className="tabular-nums text-emerald-400/60">{c.stats?.sent || 0} sent</span>
              {c.stats?.failed > 0 && <span className="tabular-nums text-red-400/60">{c.stats.failed} failed</span>}
              <span className="ml-auto font-mono tabular-nums text-white/20">{new Date(c.created_at).toLocaleDateString()}</span>
            </div>
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
              {c.status === 'draft' && (
                <Button onClick={() => handleSend(c.id)} disabled={sending === c.id} size="sm" className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90 text-xs h-7">
                  {sending === c.id ? <><Send className="w-3 h-3 mr-1 animate-pulse" /> Sending...</> : <><Send className="w-3 h-3 mr-1" /> Send Now</>}
                </Button>
              )}
              <Button onClick={() => handleDelete(c.id)} variant="ghost" size="sm" className="text-white/25 hover:text-red-400 text-xs h-7 ml-auto"><Trash2 className="w-3.5 h-3.5" /></Button>
            </div>
          </motion.div>
        ))}
        {campaigns.length === 0 && !loading && (
          <div className="glass rounded-xl p-12 text-center">
            <Mail className="w-12 h-12 text-white/10 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white/40">No campaigns yet</h3>
            <p className="text-sm text-white/25 mt-1">Create a campaign to reach multiple contacts at once</p>
          </div>
        )}
      </div>

      {/* Create Campaign Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-[#080C16] border-white/10 text-white max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Create Campaign</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-white/40 mb-1 block">Campaign Name</label>
                <Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} placeholder="e.g., January Outreach" className="bg-black/20 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Type</label>
                <Select value={form.type} onValueChange={(v) => setForm({...form, type: v})}>
                  <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#080C16] border-white/10">
                    <SelectItem value="campaign" className="text-white/70">Campaign (multi-send)</SelectItem>
                    <SelectItem value="one_off" className="text-white/70">One-off Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs text-white/40 mb-1 block">Subject</label>
              <Input value={form.subject} onChange={(e) => setForm({...form, subject: e.target.value})} placeholder="Use {{first_name}} for personalization" className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/40 mb-1 block">Body</label>
              <Textarea value={form.body} onChange={(e) => setForm({...form, body: e.target.value})} placeholder="Email body... Use {{first_name}}, {{last_name}}, {{company}}" rows={6} className="bg-black/20 border-white/10 text-white text-sm" />
            </div>

            {/* Recipient Selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-white/40">Select Recipients ({selectedContacts.length} selected)</label>
                <div className="flex items-center gap-2">
                  <Select value={filterStage} onValueChange={setFilterStage}>
                    <SelectTrigger className="w-32 bg-black/20 border-white/10 text-white text-[10px] h-7"><SelectValue placeholder="Filter stage" /></SelectTrigger>
                    <SelectContent className="bg-[#080C16] border-white/10">
                      <SelectItem value="all" className="text-white/70">All Stages</SelectItem>
                      {stages.map(s => <SelectItem key={s.id} value={s.id} className="text-white/70">{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button onClick={selectAll} variant="ghost" size="sm" className="text-xs text-cyan-400/60 h-7">Select All</Button>
                </div>
              </div>
              <ScrollArea className="max-h-[200px] glass rounded-lg">
                <div className="divide-y divide-white/3">
                  {contacts.filter(c => c.email).map(c => (
                    <div key={c.id} onClick={() => toggleContact(c.id)} className={`flex items-center gap-3 p-2.5 px-3 cursor-pointer transition-colors hover:bg-white/3 ${selectedContacts.includes(c.id) ? 'bg-cyan-400/5' : ''}`}>
                      <Checkbox checked={selectedContacts.includes(c.id)} className="border-white/15 data-[state=checked]:bg-cyan-400 data-[state=checked]:border-cyan-400" />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs text-white/70">{c.first_name} {c.last_name}</span>
                        <span className="text-[10px] text-white/30 ml-2">{c.email}</span>
                      </div>
                      <Badge variant="outline" className="text-[8px] py-0 border-white/8 text-white/25">{c.stage?.replace(/_/g,' ')}</Badge>
                    </div>
                  ))}
                  {contacts.filter(c => c.email).length === 0 && <div className="p-4 text-center text-xs text-white/25">No contacts with email</div>}
                </div>
              </ScrollArea>
            </div>
          </div>
          <DialogFooter className="mt-3">
            <Button variant="outline" onClick={() => setCreateOpen(false)} className="border-white/10 text-white/50">Cancel</Button>
            <Button onClick={handleCreate} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Create Campaign</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
