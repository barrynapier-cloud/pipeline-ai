import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import { Plus, FileText, Trash2, Edit, Mail, MessageSquare } from 'lucide-react';

export default function Templates() {
  const { API, activeBrand } = useApp();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editTemplate, setEditTemplate] = useState(null);
  const [form, setForm] = useState({ name: '', type: 'email', subject: '', body: '', category: 'general' });

  const fetchTemplates = useCallback(async () => {
    try {
      const url = activeBrand ? `${API}/api/templates?brand_id=${activeBrand.id}` : `${API}/api/templates`;
      const res = await fetch(url);
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API, activeBrand]);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleSave = async () => {
    try {
      const body = { ...form, brand_id: activeBrand?.id || '' };
      const url = editTemplate ? `${API}/api/templates/${editTemplate.id}` : `${API}/api/templates`;
      const method = editTemplate ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        toast.success(editTemplate ? 'Template updated' : 'Template created');
        setEditOpen(false);
        setEditTemplate(null);
        setForm({ name: '', type: 'email', subject: '', body: '', category: 'general' });
        fetchTemplates();
      }
    } catch (e) {
      toast.error('Failed to save template');
    }
  };

  const handleEdit = (t) => {
    setEditTemplate(t);
    setForm({ name: t.name, type: t.type, subject: t.subject || '', body: t.body || '', category: t.category || 'general' });
    setEditOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this template?')) return;
    await fetch(`${API}/api/templates/${id}`, { method: 'DELETE' });
    toast.success('Template deleted');
    fetchTemplates();
  };

  return (
    <div data-testid="template-editor">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Templates</h1>
          <p className="text-sm text-white/50 mt-1">Email and SMS templates for outreach</p>
        </div>
        <Button
          onClick={() => { setEditTemplate(null); setForm({ name: '', type: 'email', subject: '', body: '', category: 'general' }); setEditOpen(true); }}
          className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90"
        >
          <Plus className="w-4 h-4 mr-2" /> New Template
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map(t => (
          <div key={t.id} className="glass rounded-xl p-5 glass-hover transition-all duration-200">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                {t.type === 'email' ? <Mail className="w-4 h-4 text-blue-400" /> : <MessageSquare className="w-4 h-4 text-green-400" />}
                <h3 className="font-semibold text-white text-sm">{t.name}</h3>
              </div>
              <Badge variant="outline" className="text-[10px] border-white/10 text-white/40">{t.type}</Badge>
            </div>
            {t.subject && <p className="text-xs text-white/50 mb-2">Subject: {t.subject}</p>}
            <p className="text-xs text-white/40 line-clamp-3">{t.body}</p>
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/8">
              <Button variant="ghost" size="sm" onClick={() => handleEdit(t)} className="text-white/40 hover:text-cyan-400 text-xs h-7">
                <Edit className="w-3 h-3 mr-1" /> Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleDelete(t.id)} className="text-white/40 hover:text-red-400 text-xs h-7 ml-auto">
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        ))}

        {templates.length === 0 && !loading && (
          <div className="col-span-full glass rounded-xl p-12 text-center">
            <FileText className="w-12 h-12 text-white/20 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white/50">No templates yet</h3>
            <p className="text-sm text-white/30 mt-1">Create email and SMS templates for your outreach</p>
          </div>
        )}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>{editTemplate ? 'Edit' : 'Create'} Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-white/50 mb-1 block">Name</label>
                <Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="bg-black/20 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Type</label>
                <Select value={form.type} onValueChange={(v) => setForm({...form, type: v})}>
                  <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#0A1020] border-white/10">
                    <SelectItem value="email" className="text-white/80">Email</SelectItem>
                    <SelectItem value="sms" className="text-white/80">SMS</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.type === 'email' && (
              <div>
                <label className="text-xs text-white/50 mb-1 block">Subject</label>
                <Input value={form.subject} onChange={(e) => setForm({...form, subject: e.target.value})} placeholder="Use {{first_name}} for variables" className="bg-black/20 border-white/10 text-white" />
              </div>
            )}
            <div>
              <label className="text-xs text-white/50 mb-1 block">Body</label>
              <Textarea value={form.body} onChange={(e) => setForm({...form, body: e.target.value})} placeholder="Template content..." rows={8} className="bg-black/20 border-white/10 text-white font-mono text-sm" />
            </div>
            <p className="text-[10px] text-white/30">Variables: {'{{first_name}}, {{last_name}}, {{company}}, {{brand_name}}'}</p>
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
