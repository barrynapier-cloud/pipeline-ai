import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { ScrollArea } from '../components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { Plus, Search, User, Mail, Phone, MapPin, Star, GripVertical, MoreHorizontal, Sparkles, ArrowRight, Building2 } from 'lucide-react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragOverlay } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function LeadCard({ lead, onClick }) {
  const scoreColor = lead.score >= 70 ? 'text-emerald-400' : lead.score >= 40 ? 'text-amber-400' : 'text-red-400';
  const scoreGlow = lead.score >= 70 ? 'shadow-[0_0_8px_rgba(52,211,153,0.3)]' : lead.score >= 40 ? 'shadow-[0_0_8px_rgba(251,191,36,0.3)]' : '';

  return (
    <motion.div
      data-testid={`kanban-lead-card-${lead.id}`}
      onClick={onClick}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      className="glass rounded-xl p-4 cursor-pointer relative group gradient-border card-lift scanlines"
    >
      <div className="flex items-start justify-between mb-2\">\n        <h4 className=\"text-sm font-semibold text-white/90 glitch-text\">\n          {lead.first_name} {lead.last_name}\n        </h4>\n        <span className={`text-xs font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-black/30 ${scoreColor} ${scoreGlow}`}>{lead.score}</span>\n      </div>\n      \n      {lead.company && (\n        <p className=\"text-[11px] text-white/40 mb-2\">{lead.company}</p>\n      )}\n\n      <div className=\"space-y-1\">\n        {lead.email && (\n          <div className=\"flex items-center gap-1.5\">\n            <Mail className=\"w-3 h-3 text-white/20\" />\n            <span className=\"text-[11px] text-white/40 truncate\">{lead.email}</span>\n          </div>\n        )}\n        {lead.location && (\n          <div className=\"flex items-center gap-1.5\">\n            <MapPin className=\"w-3 h-3 text-white/20\" />\n            <span className=\"text-[11px] text-white/40 truncate\">{lead.location}</span>\n          </div>\n        )}\n      </div>\n\n      {lead.tags?.length > 0 && (\n        <div className=\"flex flex-wrap gap-1 mt-2.5\">\n          {lead.tags.slice(0, 3).map(tag => (\n            <span key={tag} className=\"text-[9px] py-0.5 px-1.5 rounded-full bg-white/5 text-white/35 border border-white/8\">\n              {tag}\n            </span>\n          ))}\n        </div>\n      )}\n\n      {lead.last_touchpoint && (\n        <p className=\"text-[9px] text-white/20 mt-2 font-mono tabular-nums\">\n          Last touch: {new Date(lead.last_touchpoint).toLocaleDateString()}\n        </p>\n      )}\n    </motion.div>\n  );\n}

function KanbanColumn({ stageId, stage, leads, onAddLead, onLeadClick }) {
  return (
    <div
      data-testid={`kanban-column-${stageId}`}
      className="kanban-column flex-shrink-0 flex flex-col h-full"
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stage.color || '#00F0FF' }} />
          <h3 className="text-sm font-semibold text-white/80" style={{ fontFamily: 'Space Grotesk' }}>
            {stage.name}
          </h3>
          <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-white/15 text-white/50 tabular-nums">
            {leads.length}
          </Badge>
        </div>
        <Button
          data-testid={`kanban-column-add-lead-${stageId}`}
          variant="ghost"
          size="icon"
          onClick={() => onAddLead(stageId)}
          className="w-6 h-6 text-white/30 hover:text-cyan-400 hover:bg-cyan-400/10"
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Cards */}
      <ScrollArea className="flex-1">
        <div className="space-y-2.5 pr-1 pb-4">
          {leads.map(lead => (
            <LeadCard key={lead.id} lead={lead} onClick={() => onLeadClick(lead)} />
          ))}
          {leads.length === 0 && (
            <div className="text-center py-8 text-white/20 text-xs">
              No leads in this stage
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

export default function Dashboard() {
  const { API, activeBrand, brands, stats } = useApp();
  const navigate = useNavigate();
  const [kanbanData, setKanbanData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [addLeadStage, setAddLeadStage] = useState('');
  const [newLead, setNewLead] = useState({ first_name: '', last_name: '', email: '', phone: '', company: '', location: '', source: 'manual' });
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [emailText, setEmailText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const fetchKanban = useCallback(async () => {
    if (!activeBrand?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/leads/kanban/${activeBrand.id}`);
      const data = await res.json();
      setKanbanData(data.kanban);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [API, activeBrand]);

  useEffect(() => {
    fetchKanban();
  }, [fetchKanban]);

  const handleAddLead = async () => {
    try {
      const res = await fetch(`${API}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newLead, brand_id: activeBrand.id, stage: addLeadStage || 'new_inquiry' })
      });
      if (res.ok) {
        toast.success('Lead created!');
        setAddLeadOpen(false);
        setNewLead({ first_name: '', last_name: '', email: '', phone: '', company: '', location: '', source: 'manual' });
        fetchKanban();
      }
    } catch (e) {
      toast.error('Failed to create lead');
    }
  };

  const handleAnalyzeEmail = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch(`${API}/api/ai/analyze-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from_email: 'incoming@email.com',
          subject: 'Franchise Inquiry',
          body: emailText,
          brand_name: activeBrand?.name || ''
        })
      });
      const data = await res.json();
      const analysis = data.analysis;

      if (analysis && analysis.lead_fields) {
        // Create lead from analysis
        const leadRes = await fetch(`${API}/api/leads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...analysis.lead_fields,
            brand_id: activeBrand?.id || '',
            stage: analysis.stage || 'new_inquiry',
            score: analysis.lead_score || 50,
            tags: analysis.tags || [],
            source: 'email_ai'
          })
        });
        if (leadRes.ok) {
          toast.success(`AI created lead: ${analysis.lead_fields.first_name} ${analysis.lead_fields.last_name} (Score: ${analysis.lead_score})`);
          setAnalyzeOpen(false);
          setEmailText('');
          fetchKanban();
        }
      }
    } catch (e) {
      toast.error('AI analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!active || !over) return;
    
    const leadId = active.id;
    const newStage = over.id;
    
    // Find the lead
    let foundLead = null;
    if (kanbanData) {
      for (const [stageId, stageData] of Object.entries(kanbanData)) {
        const lead = stageData.leads.find(l => l.id === leadId);
        if (lead) {
          foundLead = lead;
          break;
        }
      }
    }
    
    if (foundLead && foundLead.stage !== newStage) {
      try {
        await fetch(`${API}/api/leads/${leadId}/move-stage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stage: newStage })
        });
        toast.success(`Moved to ${newStage}`);
        fetchKanban();
      } catch (e) {
        toast.error('Failed to move lead');
      }
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  if (!activeBrand) {
    return (
      <div data-testid="dashboard-page" className="flex items-center justify-center h-[60vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center glass rounded-2xl p-12 max-w-md gradient-border gradient-border-always"
        >
          <Building2 className="w-12 h-12 text-pink-500/50 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2" style={{ fontFamily: 'Space Grotesk' }}>No Brand Selected</h2>
          <p className="text-sm text-white/40 mb-4">Create a brand to start managing your franchise pipeline.</p>
          <Button
            onClick={() => navigate('/brands')}
            className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90"
          >
            <Plus className="w-4 h-4 mr-2" /> Create Brand
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div data-testid="dashboard-page" className="h-full flex flex-col">
      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Leads', value: stats?.total_leads || 0, color: '#00F0FF', glow: 'cyan' },
          { label: 'Active', value: stats?.active_leads || 0, color: '#FF0080', glow: 'pink' },
          { label: 'New This Month', value: stats?.new_this_month || 0, color: '#AA78FF', glow: 'violet' },
          { label: 'Brands', value: stats?.total_brands || 0, color: '#2BC48A', glow: 'green' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.4 }}
            className="glass rounded-xl p-4 card-lift gradient-border relative overflow-hidden"
          >
            <p className="text-[10px] text-white/35 uppercase tracking-wider mb-1">{stat.label}</p>
            <p className="text-3xl font-bold tabular-nums" style={{ fontFamily: 'Space Grotesk', color: stat.color }}>
              {stat.value}
            </p>
            <div className="absolute top-0 right-0 w-16 h-16 rounded-full opacity-5" style={{ background: stat.color, filter: 'blur(20px)' }} />
          </motion.div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input
              data-testid="kanban-search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search leads..."
              className="pl-9 w-64 bg-black/20 border-white/10 text-white placeholder:text-white/30 h-9"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            data-testid="ai-analyze-email-button"
            onClick={() => setAnalyzeOpen(true)}
            variant="outline"
            className="border-pink-500/30 text-pink-400 hover:bg-pink-500/10 h-9"
          >
            <Sparkles className="w-4 h-4 mr-2" /> AI Analyze Email
          </Button>
          <Button
            data-testid="kanban-add-lead-button"
            onClick={() => { setAddLeadStage('new_inquiry'); setAddLeadOpen(true); }}
            className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90 h-9 shadow-[0_0_15px_rgba(0,240,255,0.15)]"
          >
            <Plus className="w-4 h-4 mr-2" /> Add Lead
          </Button>
        </div>
      </div>

      {/* Kanban Board */}
      {loading ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[1,2,3,4].map(i => (
            <div key={i} className="kanban-column flex-shrink-0">
              <div className="h-6 w-24 bg-white/5 rounded mb-3 animate-pulse" />
              {[1,2,3].map(j => (
                <div key={j} className="h-24 bg-white/5 rounded-xl mb-2 animate-pulse" />
              ))}
            </div>
          ))}
        </div>
      ) : kanbanData ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div data-testid="kanban-board" className="flex gap-4 overflow-x-auto pb-4 flex-1" style={{ minHeight: 0 }}>
            {Object.entries(kanbanData).map(([stageId, stageData]) => {
              let filteredLeads = stageData.leads;
              if (searchTerm) {
                const term = searchTerm.toLowerCase();
                filteredLeads = filteredLeads.filter(l =>
                  `${l.first_name} ${l.last_name} ${l.email} ${l.company}`.toLowerCase().includes(term)
                );
              }
              return (
                <KanbanColumn
                  key={stageId}
                  stageId={stageId}
                  stage={stageData.stage}
                  leads={filteredLeads}
                  onAddLead={(stage) => { setAddLeadStage(stage); setAddLeadOpen(true); }}
                  onLeadClick={(lead) => navigate(`/leads/${lead.id}`)}
                />
              );
            })}
          </div>
        </DndContext>
      ) : null}

      {/* Add Lead Dialog */}
      <Dialog open={addLeadOpen} onOpenChange={setAddLeadOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Add New Lead</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-white/50 mb-1 block">First Name</label>
                <Input data-testid="lead-first-name" value={newLead.first_name} onChange={(e) => setNewLead({...newLead, first_name: e.target.value})} className="bg-black/20 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Last Name</label>
                <Input data-testid="lead-last-name" value={newLead.last_name} onChange={(e) => setNewLead({...newLead, last_name: e.target.value})} className="bg-black/20 border-white/10 text-white" />
              </div>
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Email</label>
              <Input data-testid="lead-email" value={newLead.email} onChange={(e) => setNewLead({...newLead, email: e.target.value})} className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Phone</label>
              <Input data-testid="lead-phone" value={newLead.phone} onChange={(e) => setNewLead({...newLead, phone: e.target.value})} className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Company</label>
              <Input data-testid="lead-company" value={newLead.company} onChange={(e) => setNewLead({...newLead, company: e.target.value})} className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Location</label>
              <Input data-testid="lead-location" value={newLead.location} onChange={(e) => setNewLead({...newLead, location: e.target.value})} className="bg-black/20 border-white/10 text-white" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddLeadOpen(false)} className="border-white/10 text-white/50">Cancel</Button>
            <Button data-testid="lead-save-button" onClick={handleAddLead} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Create Lead</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Analyze Email Dialog */}
      <Dialog open={analyzeOpen} onOpenChange={setAnalyzeOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" style={{ fontFamily: 'Space Grotesk' }}>
              <Sparkles className="w-5 h-5 text-cyan-400" /> AI Email Analysis
            </DialogTitle>
          </DialogHeader>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Paste the franchise inquiry email</label>
            <Textarea
              data-testid="ai-email-textarea"
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="Paste the email content here..."
              rows={8}
              className="bg-black/20 border-white/10 text-white placeholder:text-white/30"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnalyzeOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button
              data-testid="ai-analyze-submit"
              onClick={handleAnalyzeEmail}
              disabled={analyzing || !emailText.trim()}
              className="bg-cyan-400/90 text-slate-950 hover:bg-cyan-300"
            >
              {analyzing ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                  Analyzing...
                </div>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Analyze & Create Lead</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
