import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { ScrollArea } from '../components/ui/scroll-area';
import { Separator } from '../components/ui/separator';
import { toast } from 'sonner';
import {
  ArrowLeft, Mail, Phone, MapPin, Building2, User, Star,
  MessageSquare, Sparkles, Send, RefreshCw, Copy, Clock,
  Linkedin, Globe, Zap, CheckCircle, AlertCircle, ChevronRight,
  Activity, BarChart3, Shield
} from 'lucide-react';

export default function ContactDetail() {
  const { contactId } = useParams();
  const navigate = useNavigate();
  const { API, activeBrand, brands } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [enrichLoading, setEnrichLoading] = useState(false);
  const [actionsLoading, setActionsLoading] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState(null);
  const [smsText, setSmsText] = useState('');
  const [smsLoading, setSmsLoading] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);
  const [aiTab, setAiTab] = useState('overview');

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/contacts/${contactId}`);
      const result = await res.json();
      setData(result);
    } catch (e) { toast.error('Failed to load contact'); }
    finally { setLoading(false); }
  }, [API, contactId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const contact = data?.contact;
  const touchpoints = data?.touchpoints || [];
  const brand = data?.brand;
  const pipeline = data?.pipeline_position;
  const activitySummary = data?.activity_summary;
  const enrichment = contact?.enrichment_data;
  const stages = brand?.pipeline_stages || [];

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    await fetch(`${API}/api/leads/${contactId}/touchpoint`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'note', content: noteText, direction: 'internal' })
    });
    setNoteText(''); toast.success('Note added'); fetchData();
  };

  const handleDraft = async () => {
    setDraftLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/draft-reply`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_name: `${contact.first_name} ${contact.last_name}`,
          lead_context: JSON.stringify({ stage: contact.stage, score: contact.score, location: contact.location }),
          reply_type: 'email', brand_name: brand?.name || ''
        })
      });
      const d = await res.json();
      if (d.draft?.body) { setDraftText(d.draft.body); setEmailBody(d.draft.body); if (d.draft.subject) setEmailSubject(d.draft.subject); toast.success('Draft generated!'); }
    } catch (e) { toast.error('Draft failed'); }
    finally { setDraftLoading(false); }
  };

  const handleEnrich = async () => {
    setEnrichLoading(true);
    try {
      await fetch(`${API}/api/ai/enrich-lead`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_id: contactId, name: `${contact.first_name} ${contact.last_name}`, email: contact.email, phone: contact.phone, linkedin: contact.linkedin, location: contact.location })
      });
      toast.success('Contact enriched!'); fetchData();
    } catch (e) { toast.error('Enrichment failed'); }
    finally { setEnrichLoading(false); }
  };

  const handleSuggestActions = async () => {
    setActionsLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/suggest-actions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_data: contact, brand_name: brand?.name || '', touchpoint_history: touchpoints.slice(0, 10) })
      });
      const d = await res.json();
      setSuggestedActions(d.suggestions);
    } catch (e) { toast.error('Failed'); }
    finally { setActionsLoading(false); }
  };

  const handleStageChange = async (newStage) => {
    await fetch(`${API}/api/leads/${contactId}/move-stage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: newStage })
    });
    toast.success('Stage updated'); fetchData();
  };

  const handleSendEmail = async () => {
    if (!emailBody.trim()) return;
    setEmailSending(true);
    try {
      const res = await fetch(`${API}/api/email/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: contact.email, subject: emailSubject, body: emailBody, lead_id: contactId })
      });
      if (res.ok) { toast.success('Email sent!'); setEmailBody(''); setEmailSubject(''); fetchData(); }
      else { const d = await res.json(); toast.error(d.detail || 'Email failed - connect Gmail/Outlook in Settings'); }
    } catch (e) { toast.error('Email failed'); }
    finally { setEmailSending(false); }
  };

  const handleSendSms = async () => {
    if (!smsText.trim() || !contact.phone) return;
    setSmsLoading(true);
    try {
      const res = await fetch(`${API}/api/sms/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: contact.phone, body: smsText, lead_id: contactId })
      });
      if (res.ok) { toast.success('SMS sent!'); setSmsText(''); fetchData(); }
      else { const d = await res.json(); toast.error(d.detail || 'SMS failed - connect Twilio in Settings'); }
    } catch (e) { toast.error('SMS failed'); }
    finally { setSmsLoading(false); }
  };

  if (loading) return <div className="flex items-center justify-center h-[60vh]"><div className="w-8 h-8 border-2 border-cyan-400 border-t-pink-500 rounded-full animate-spin" /></div>;
  if (!contact) return <div className="text-center py-12 text-white/40"><p>Contact not found</p><Button variant="ghost" onClick={() => navigate('/contacts')} className="mt-4 text-cyan-400">Back to Contacts</Button></div>;

  return (
    <div data-testid="contact-detail-page">
      {/* Header */}
      <div className="flex items-center gap-4 mb-5">
        <Button variant="ghost" size="icon" onClick={() => navigate('/contacts')} className="text-white/50 hover:text-white"><ArrowLeft className="w-5 h-5" /></Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/20 to-pink-500/15 flex items-center justify-center text-sm font-bold text-white/60">
              {(contact.first_name?.[0] || '')}{(contact.last_name?.[0] || '')}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>{contact.first_name} {contact.last_name}</h1>
              <p className="text-xs text-white/40">{contact.company}{contact.location ? ` | ${contact.location}` : ''}</p>
            </div>
            <Badge className="bg-cyan-400/15 text-cyan-400 border-cyan-400/25 ml-2">Score: {contact.score}</Badge>
          </div>
        </div>
        <Select value={contact.stage} onValueChange={handleStageChange}>
          <SelectTrigger data-testid="contact-stage-dropdown" className="w-48 bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-[#080C16] border-white/10">
            {stages.map(s => <SelectItem key={s.id} value={s.id} className="text-white/80"><span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />{s.name}</span></SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Pipeline Progress */}
      {pipeline && (
        <div className="glass rounded-xl p-4 mb-5">
          <div className="flex items-center gap-1">
            {pipeline.all_stages.map((s, i) => {
              const isCurrent = i === pipeline.stage_index;
              const isPast = i < pipeline.stage_index;
              return (
                <React.Fragment key={s.id}>
                  <div className={`flex-1 h-2 rounded-full transition-all duration-500 ${isCurrent ? 'bg-gradient-to-r from-cyan-400 to-pink-500 shadow-[0_0_10px_rgba(0,240,255,0.3)]' : isPast ? 'bg-cyan-400/40' : 'bg-white/6'}`} />
                  {i < pipeline.all_stages.length - 1 && <div className="w-0.5" />}
                </React.Fragment>
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            {pipeline.all_stages.map((s, i) => (
              <span key={s.id} className={`text-[9px] ${i === pipeline.stage_index ? 'text-cyan-400 font-semibold' : 'text-white/20'}`}>{s.name}</span>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Left: Info + Timeline */}
        <div className="lg:col-span-3 space-y-5">
          {/* Contact Info + Enrichment */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs text-white/40 uppercase tracking-wider font-semibold">Contact Info</h3>
              <Button onClick={handleEnrich} disabled={enrichLoading} variant="ghost" size="sm" className="text-xs text-violet-400 hover:bg-violet-400/10 h-7">
                {enrichLoading ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />} Enrich
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {contact.email && <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-cyan-400/50" /><span className="text-sm text-white/70">{contact.email}</span></div>}
              {contact.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-cyan-400/50" /><span className="text-sm text-white/70">{contact.phone}</span></div>}
              {contact.location && <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-cyan-400/50" /><span className="text-sm text-white/70">{contact.location}</span></div>}
              {contact.linkedin && <div className="flex items-center gap-2"><Linkedin className="w-3.5 h-3.5 text-cyan-400/50" /><span className="text-sm text-white/70">{contact.linkedin}</span></div>}
            </div>
            {(contact.industry_experience || contact.investment_capacity) && (
              <div className="mt-3 pt-3 border-t border-white/6 grid grid-cols-2 gap-2">
                {contact.industry_experience && <p className="text-xs text-white/50"><span className="text-white/30">Experience:</span> {contact.industry_experience}</p>}
                {contact.investment_capacity && <p className="text-xs text-white/50"><span className="text-white/30">Investment:</span> {contact.investment_capacity}</p>}
              </div>
            )}
            {/* Enrichment Data */}
            {enrichment && enrichment.enriched_profile && Object.keys(enrichment.enriched_profile).length > 0 && (
              <div className="mt-3 pt-3 border-t border-white/6">
                <p className="text-[10px] text-violet-400/60 uppercase tracking-wider mb-2">AI Enrichment</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {enrichment.enriched_profile.likely_title && <p className="text-white/50"><span className="text-white/30">Title:</span> {enrichment.enriched_profile.likely_title}</p>}
                  {enrichment.enriched_profile.likely_industry && <p className="text-white/50"><span className="text-white/30">Industry:</span> {enrichment.enriched_profile.likely_industry}</p>}
                  {enrichment.enriched_profile.franchise_readiness_score && <p className="text-white/50"><span className="text-white/30">Readiness:</span> {enrichment.enriched_profile.franchise_readiness_score}/100</p>}
                  {enrichment.enriched_profile.estimated_company_size && <p className="text-white/50"><span className="text-white/30">Company Size:</span> {enrichment.enriched_profile.estimated_company_size}</p>}
                </div>
                {enrichment.enriched_profile.business_signals?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">{enrichment.enriched_profile.business_signals.map((s, i) => <Badge key={i} variant="outline" className="text-[9px] border-violet-400/15 text-violet-300/60">{s}</Badge>)}</div>
                )}
                <p className="text-[9px] text-white/20 mt-2">Quality: {enrichment.data_quality} | Sources: {enrichment.sources?.join(', ')}</p>
              </div>
            )}
            {contact.tags?.length > 0 && <div className="flex flex-wrap gap-1 mt-3">{contact.tags.map(t => <span key={t} className="text-[9px] py-0.5 px-1.5 rounded-full bg-white/5 text-white/30 border border-white/6">{t}</span>)}</div>}
          </div>

          {/* Activity Stats */}
          {activitySummary && (
            <div className="grid grid-cols-5 gap-2">
              {[{l:'Total',v:activitySummary.total_touchpoints,c:'white'},{l:'Emails',v:activitySummary.emails,c:'#2E84FF'},{l:'SMS',v:activitySummary.sms,c:'#2BC48A'},{l:'Notes',v:activitySummary.notes,c:'#FFB347'},{l:'Days Idle',v:activitySummary.days_since_last ?? '-',c:activitySummary.days_since_last > 7 ? '#FF6B6B' : '#00F0FF'}].map(s => (
                <div key={s.l} className="glass rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold tabular-nums" style={{fontFamily:'Space Grotesk',color:s.c}}>{s.v}</p>
                  <p className="text-[9px] text-white/25">{s.l}</p>
                </div>
              ))}
            </div>
          )}

          {/* Timeline */}
          <div className="glass rounded-xl p-5">
            <h3 className="text-xs text-white/40 uppercase tracking-wider font-semibold mb-3">Activity Timeline</h3>
            <div className="flex gap-2 mb-3">
              <Input data-testid="contact-note-input" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a note..." className="bg-black/20 border-white/10 text-white placeholder:text-white/25 flex-1 h-9" onKeyDown={(e) => e.key === 'Enter' && handleAddNote()} />
              <Button onClick={handleAddNote} size="icon" className="bg-cyan-400/15 text-cyan-400 hover:bg-cyan-400/25 h-9 w-9"><Send className="w-4 h-4" /></Button>
            </div>
            <ScrollArea className="max-h-[350px]">
              <div className="space-y-2.5">
                {touchpoints.map(tp => (
                  <div key={tp.id} className="flex gap-3">
                    <div className="flex flex-col items-center"><div className={`w-1.5 h-1.5 rounded-full mt-2 ${tp.type==='email'?'bg-blue-400':tp.type==='sms'?'bg-green-400':tp.type==='stage_change'?'bg-amber-400':'bg-white/20'}`} /><div className="w-px flex-1 bg-white/5" /></div>
                    <div className="flex-1 pb-2.5">
                      <div className="flex items-center gap-2"><Badge variant="outline" className="text-[9px] py-0 border-white/8 text-white/35">{tp.type}</Badge>{tp.direction && <span className="text-[9px] text-white/20">{tp.direction}</span>}<span className="text-[9px] text-white/15 font-mono tabular-nums ml-auto">{new Date(tp.created_at).toLocaleString()}</span></div>
                      <p className="text-xs text-white/55 mt-1 whitespace-pre-wrap">{tp.content}</p>
                    </div>
                  </div>
                ))}
                {touchpoints.length === 0 && <p className="text-xs text-white/20 text-center py-6">No activity yet</p>}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-2">
          <div className="glass rounded-xl p-5 sticky top-20 gradient-border">
            <Tabs value={aiTab} onValueChange={setAiTab}>
              <TabsList className="bg-black/20 border border-white/8 w-full">
                <TabsTrigger value="overview" className="flex-1 text-[10px] data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Message</TabsTrigger>
                <TabsTrigger value="actions" className="flex-1 text-[10px] data-[state=active]:bg-pink-400/10 data-[state=active]:text-pink-400">AI Actions</TabsTrigger>
              </TabsList>

              {/* Message Tab - Email + SMS */}
              <TabsContent value="overview" className="mt-3 space-y-4">
                {/* AI Draft */}
                <Button onClick={handleDraft} disabled={draftLoading} className="w-full bg-gradient-to-r from-cyan-400/20 to-pink-500/15 text-cyan-400 hover:opacity-80 border border-cyan-400/15 h-9 text-xs">
                  {draftLoading ? <><RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Drafting...</> : <><Sparkles className="w-3.5 h-3.5 mr-1.5" /> AI Draft Reply</>}
                </Button>

                {/* Email */}
                <div className="space-y-2">
                  <p className="text-[10px] text-white/30 uppercase tracking-wider">Email</p>
                  <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Subject" className="bg-black/20 border-white/8 text-white text-xs h-8" />
                  <Textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} placeholder="Email body..." rows={5} className="bg-black/20 border-white/8 text-white text-xs" />
                  <div className="flex gap-2">
                    <Button onClick={() => setEmailBody(draftText)} disabled={!draftText} variant="outline" className="flex-1 border-white/8 text-white/40 text-[10px] h-7">Insert Draft</Button>
                    <Button data-testid="contact-send-email" onClick={handleSendEmail} disabled={emailSending || !emailBody.trim()} className="flex-1 bg-blue-500/80 text-white hover:bg-blue-400 text-[10px] h-7">
                      {emailSending ? <RefreshCw className="w-3 h-3 animate-spin" /> : <><Send className="w-3 h-3 mr-1" /> Send</>}
                    </Button>
                  </div>
                </div>

                <Separator className="bg-white/5" />

                {/* SMS */}
                <div className="space-y-2">
                  <p className="text-[10px] text-white/30 uppercase tracking-wider">SMS {contact.phone && <span className="text-white/15 normal-case">to {contact.phone}</span>}</p>
                  <Textarea data-testid="contact-sms-textarea" value={smsText} onChange={(e) => setSmsText(e.target.value)} placeholder="SMS message..." rows={2} className="bg-black/20 border-white/8 text-white text-xs" />
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-white/15 tabular-nums">{smsText.length}/160</span>
                    <Button data-testid="contact-send-sms" onClick={handleSendSms} disabled={smsLoading || !smsText.trim() || !contact.phone} className="bg-emerald-500/80 text-white hover:bg-emerald-400 text-[10px] h-7">
                      {smsLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <><MessageSquare className="w-3 h-3 mr-1" /> Send SMS</>}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {/* AI Actions Tab */}
              <TabsContent value="actions" className="mt-3 space-y-3">
                <Button onClick={handleSuggestActions} disabled={actionsLoading} className="w-full bg-pink-500/15 text-pink-400 hover:bg-pink-500/25 border border-pink-500/15 h-9 text-xs">
                  {actionsLoading ? <><RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Thinking...</> : <><Zap className="w-3.5 h-3.5 mr-1.5" /> Suggest Next Actions</>}
                </Button>
                {suggestedActions?.actions?.map((a, i) => (
                  <div key={i} className="glass rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <Badge variant="outline" className="text-[9px] border-pink-400/20 text-pink-400">{a.action_type}</Badge>
                      <span className="text-[9px] text-white/20">Priority {a.priority}</span>
                    </div>
                    <p className="text-[11px] text-white/55">{a.description}</p>
                  </div>
                ))}
                {suggestedActions?.reasoning && <p className="text-[10px] text-white/25 mt-2">{suggestedActions.reasoning}</p>}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
