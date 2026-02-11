import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  Linkedin, Globe, Zap, CheckCircle, AlertCircle, ChevronRight
} from 'lucide-react';

export default function LeadDetail() {
  const { leadId } = useParams();
  const navigate = useNavigate();
  const { API, activeBrand, brands } = useApp();
  const [lead, setLead] = useState(null);
  const [touchpoints, setTouchpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [actionsLoading, setActionsLoading] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState(null);
  const [enrichLoading, setEnrichLoading] = useState(false);
  const [enrichData, setEnrichData] = useState(null);
  const [aiTab, setAiTab] = useState('draft');
  const [smsText, setSmsText] = useState('');
  const [smsLoading, setSmsLoading] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);

  const fetchLead = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/leads/${leadId}`);
      const data = await res.json();
      setLead(data.lead);
      setTouchpoints(data.touchpoints || []);
      if (data.lead?.enrichment_data && Object.keys(data.lead.enrichment_data).length > 0) {
        setEnrichData(data.lead.enrichment_data);
      }
    } catch (e) {
      toast.error('Failed to load lead');
    } finally {
      setLoading(false);
    }
  }, [API, leadId]);

  useEffect(() => { fetchLead(); }, [fetchLead]);

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    try {
      await fetch(`${API}/api/leads/${leadId}/touchpoint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'note', content: noteText, direction: 'internal' })
      });
      setNoteText('');
      toast.success('Note added');
      fetchLead();
    } catch (e) {
      toast.error('Failed to add note');
    }
  };

  const handleDraftReply = async () => {
    setDraftLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/draft-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_name: `${lead.first_name} ${lead.last_name}`,
          lead_context: JSON.stringify({
            stage: lead.stage,
            score: lead.score,
            location: lead.location,
            experience: lead.industry_experience,
            investment: lead.investment_capacity
          }),
          reply_type: 'email',
          brand_name: activeBrand?.name || '',
          writing_samples: []
        })
      });
      const data = await res.json();
      if (data.draft?.body) {
        setDraftText(data.draft.body);
        toast.success('Draft generated!');
      }
    } catch (e) {
      toast.error('Draft generation failed');
    } finally {
      setDraftLoading(false);
    }
  };

  const handleSuggestActions = async () => {
    setActionsLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/suggest-actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_data: lead,
          brand_name: activeBrand?.name || '',
          touchpoint_history: touchpoints
        })
      });
      const data = await res.json();
      setSuggestedActions(data.suggestions);
    } catch (e) {
      toast.error('Failed to get suggestions');
    } finally {
      setActionsLoading(false);
    }
  };

  const handleEnrich = async () => {
    setEnrichLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/enrich-lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_id: leadId,
          name: `${lead.first_name} ${lead.last_name}`,
          email: lead.email,
          phone: lead.phone,
          linkedin: lead.linkedin,
          location: lead.location
        })
      });
      const data = await res.json();
      setEnrichData(data.enrichment);
      toast.success('Lead enriched!');
      fetchLead();
    } catch (e) {
      toast.error('Enrichment failed');
    } finally {
      setEnrichLoading(false);
    }
  };

  const handleStageChange = async (newStage) => {
    try {
      await fetch(`${API}/api/leads/${leadId}/move-stage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: newStage })
      });
      toast.success('Stage updated');
      fetchLead();
    } catch (e) {
      toast.error('Failed to update stage');
    }
  };

  const handleSendSms = async () => {
    if (!smsText.trim() || !lead.phone) return;
    setSmsLoading(true);
    try {
      const res = await fetch(`${API}/api/sms/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: lead.phone, body: smsText, lead_id: leadId })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('SMS sent!');
        setSmsText('');
        fetchLead();
      } else {
        toast.error(data.detail || 'SMS failed - check Twilio settings');
      }
    } catch (e) {
      toast.error('SMS send failed');
    } finally {
      setSmsLoading(false);
    }
  };

  const handleSendEmail = async () => {
    if (!emailBody.trim()) return;
    setEmailSending(true);
    try {
      const res = await fetch(`${API}/api/email/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: emailTo || lead.email,
          subject: emailSubject,
          body: emailBody,
          lead_id: leadId
        })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Email sent!');
        setEmailBody('');
        setEmailSubject('');
        fetchLead();
      } else {
        toast.error(data.detail || 'Email failed - check Gmail/Outlook connection');
      }
    } catch (e) {
      toast.error('Email send failed');
    } finally {
      setEmailSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="text-center py-12">
        <p className="text-white/50">Lead not found</p>
        <Button variant="ghost" onClick={() => navigate('/')} className="mt-4 text-cyan-400">Back to Pipeline</Button>
      </div>
    );
  }

  const brand = brands.find(b => b.id === lead.brand_id);
  const stages = brand?.pipeline_stages || [];

  return (
    <div data-testid="lead-detail-page" className="h-full">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="text-white/60 hover:text-white">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>
              {lead.first_name} {lead.last_name}
            </h1>
            <Badge className="bg-cyan-400/20 text-cyan-400 border-cyan-400/30">
              Score: {lead.score}
            </Badge>
          </div>
          <p className="text-sm text-white/50 mt-0.5">{lead.company} {lead.location ? `| ${lead.location}` : ''}</p>
        </div>
        <Select value={lead.stage} onValueChange={handleStageChange}>
          <SelectTrigger data-testid="lead-stage-dropdown" className="w-48 bg-black/20 border-white/10 text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#0A1020] border-white/10">
            {stages.map(s => (
              <SelectItem key={s.id} value={s.id} className="text-white/80">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Info + Timeline */}
        <div className="lg:col-span-3 space-y-6">
          {/* Lead Info Card */}
          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3">Contact Info</h3>
            <div className="grid grid-cols-2 gap-4">
              {lead.email && (
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-cyan-400/60" />
                  <span className="text-sm text-white/80">{lead.email}</span>
                </div>
              )}
              {lead.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-cyan-400/60" />
                  <span className="text-sm text-white/80">{lead.phone}</span>
                </div>
              )}
              {lead.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-cyan-400/60" />
                  <span className="text-sm text-white/80">{lead.location}</span>
                </div>
              )}
              {lead.linkedin && (
                <div className="flex items-center gap-2">
                  <Linkedin className="w-4 h-4 text-cyan-400/60" />
                  <span className="text-sm text-white/80">{lead.linkedin}</span>
                </div>
              )}
            </div>
            {(lead.industry_experience || lead.investment_capacity) && (
              <div className="mt-3 pt-3 border-t border-white/8">
                {lead.industry_experience && (
                  <p className="text-sm text-white/60"><span className="text-white/40">Experience:</span> {lead.industry_experience}</p>
                )}
                {lead.investment_capacity && (
                  <p className="text-sm text-white/60 mt-1"><span className="text-white/40">Investment:</span> {lead.investment_capacity}</p>
                )}
              </div>
            )}
            {lead.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {lead.tags.map(tag => (
                  <Badge key={tag} variant="outline" className="text-[10px] border-white/10 text-white/50">{tag}</Badge>
                ))}
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Activity Timeline</h3>
              <Badge variant="outline" className="text-[10px] border-white/10 text-white/40 tabular-nums">
                {touchpoints.length} events
              </Badge>
            </div>

            {/* Add Note */}
            <div className="flex gap-2 mb-4">
              <Input
                data-testid="lead-note-input"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note..."
                className="bg-black/20 border-white/10 text-white placeholder:text-white/30 flex-1"
                onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
              />
              <Button data-testid="lead-save-notes-button" onClick={handleAddNote} size="icon" className="bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30">
                <Send className="w-4 h-4" />
              </Button>
            </div>

            <ScrollArea data-testid="lead-activity-timeline" className="max-h-[400px]">
              <div className="space-y-3">
                {touchpoints.map(tp => (
                  <div key={tp.id} className="flex gap-3 group">
                    <div className="flex flex-col items-center">
                      <div className={`w-2 h-2 rounded-full mt-2 ${
                        tp.type === 'email' ? 'bg-blue-400' :
                        tp.type === 'sms' ? 'bg-green-400' :
                        tp.type === 'stage_change' ? 'bg-yellow-400' :
                        tp.type === 'note' ? 'bg-white/30' : 'bg-white/20'
                      }`} />
                      <div className="w-px flex-1 bg-white/8" />
                    </div>
                    <div className="flex-1 pb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] py-0 border-white/10 text-white/40">{tp.type}</Badge>
                        <span className="text-[10px] text-white/25 font-mono tabular-nums">
                          {new Date(tp.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-white/70 mt-1">{tp.content}</p>
                    </div>
                  </div>
                ))}
                {touchpoints.length === 0 && (
                  <p className="text-sm text-white/30 text-center py-4">No activity yet</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Right: AI Panel */}
        <div data-testid="lead-ai-panel" className="lg:col-span-2">
          <div className="glass rounded-xl p-5 sticky top-24">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" /> AI Assistant
            </h3>

            <Tabs value={aiTab} onValueChange={setAiTab}>
              <TabsList className="bg-black/20 border border-white/10 w-full">
                <TabsTrigger value="draft" className="flex-1 text-xs data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Draft</TabsTrigger>
                <TabsTrigger value="send" className="flex-1 text-xs data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Send</TabsTrigger>
                <TabsTrigger value="actions" className="flex-1 text-xs data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Actions</TabsTrigger>
                <TabsTrigger value="enrich" className="flex-1 text-xs data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Enrich</TabsTrigger>
              </TabsList>

              <TabsContent value="draft" className="mt-4 space-y-3">
                <Button
                  data-testid="lead-ai-draft-button"
                  onClick={handleDraftReply}
                  disabled={draftLoading}
                  className="w-full bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30 border border-cyan-400/20"
                >
                  {draftLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                      Generating...
                    </div>
                  ) : (
                    <><Sparkles className="w-4 h-4 mr-2" /> Generate Draft Reply</>
                  )}
                </Button>
                {draftText && (
                  <>
                    <Textarea
                      data-testid="lead-ai-draft-textarea"
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      rows={10}
                      className="bg-black/20 border-white/10 text-white text-sm"
                    />
                    <div className="flex gap-2">
                      <Button
                        data-testid="lead-ai-insert-draft-button"
                        onClick={() => {
                          navigator.clipboard.writeText(draftText);
                          toast.success('Copied to clipboard!');
                        }}
                        className="flex-1 bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90"
                      >
                        <Copy className="w-4 h-4 mr-2" /> Copy Draft
                      </Button>
                      <Button
                        onClick={handleDraftReply}
                        variant="outline"
                        className="border-white/10 text-white/60"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    </div>
                  </>
                )}
              </TabsContent>

              {/* Send Tab - Email & SMS */}
              <TabsContent value="send" className="mt-4 space-y-4">
                {/* Email Section */}
                <div className="space-y-2">
                  <h4 className="text-xs text-white/50 uppercase tracking-wider flex items-center gap-1.5">
                    <Mail className="w-3 h-3" /> Send Email
                  </h4>
                  <Input
                    value={emailTo || lead.email}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="To email"
                    className="bg-black/20 border-white/10 text-white text-xs h-8"
                  />
                  <Input
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Subject"
                    className="bg-black/20 border-white/10 text-white text-xs h-8"
                  />
                  <Textarea
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder="Email body... (Use Draft tab to AI-generate)"
                    rows={4}
                    className="bg-black/20 border-white/10 text-white text-xs"
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={() => { setEmailBody(draftText); }}
                      disabled={!draftText}
                      variant="outline"
                      className="flex-1 border-white/10 text-white/50 text-xs h-8"
                    >
                      Insert AI Draft
                    </Button>
                    <Button
                      data-testid="lead-send-email-button"
                      onClick={handleSendEmail}
                      disabled={emailSending || !emailBody.trim()}
                      className="flex-1 bg-blue-400/90 text-white hover:bg-blue-300 text-xs h-8"
                    >
                      {emailSending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <><Send className="w-3.5 h-3.5 mr-1" /> Send Email</>}
                    </Button>
                  </div>
                  <p className="text-[10px] text-white/25">Requires Gmail or Outlook connected in Settings</p>
                </div>

                <Separator className="bg-white/8" />

                {/* SMS Section */}
                <div className="space-y-2">
                  <h4 className="text-xs text-white/50 uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare className="w-3 h-3" /> Send SMS
                  </h4>
                  <div className="flex items-center gap-2 mb-1">
                    <Phone className="w-3.5 h-3.5 text-white/30" />
                    <span className="text-xs text-white/50">{lead.phone || 'No phone number'}</span>
                  </div>
                  <Textarea
                    data-testid="lead-sms-textarea"
                    value={smsText}
                    onChange={(e) => setSmsText(e.target.value)}
                    placeholder="Type your SMS message..."
                    rows={3}
                    className="bg-black/20 border-white/10 text-white text-xs"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-white/25">{smsText.length}/160 chars</span>
                    <Button
                      data-testid="lead-send-sms-button"
                      onClick={handleSendSms}
                      disabled={smsLoading || !smsText.trim() || !lead.phone}
                      className="bg-green-400/90 text-slate-950 hover:bg-green-300 text-xs h-8"
                    >
                      {smsLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <><Send className="w-3.5 h-3.5 mr-1" /> Send SMS</>}
                    </Button>
                  </div>
                  <p className="text-[10px] text-white/25">Requires Twilio configured in Settings</p>
                </div>
              </TabsContent>

              <TabsContent value="actions" className="mt-4 space-y-3">
                <Button
                  onClick={handleSuggestActions}
                  disabled={actionsLoading}
                  className="w-full bg-blue-400/20 text-blue-400 hover:bg-blue-400/30 border border-blue-400/20"
                >
                  {actionsLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                      Thinking...
                    </div>
                  ) : (
                    <><Zap className="w-4 h-4 mr-2" /> Suggest Next Actions</>
                  )}
                </Button>
                {suggestedActions && (
                  <div className="space-y-2">
                    {suggestedActions.actions?.map((action, i) => (
                      <div key={i} className="glass rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <Badge variant="outline" className="text-[10px] border-blue-400/30 text-blue-400">
                            {action.action_type}
                          </Badge>
                          <span className="text-[10px] text-white/30">Priority: {action.priority}</span>
                        </div>
                        <p className="text-xs text-white/70">{action.description}</p>
                      </div>
                    ))}
                    {suggestedActions.reasoning && (
                      <p className="text-xs text-white/40 mt-2">{suggestedActions.reasoning}</p>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="enrich" className="mt-4 space-y-3">
                <Button
                  onClick={handleEnrich}
                  disabled={enrichLoading}
                  className="w-full bg-violet-400/20 text-violet-400 hover:bg-violet-400/30 border border-violet-400/20"
                >
                  {enrichLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
                      Enriching...
                    </div>
                  ) : (
                    <><Globe className="w-4 h-4 mr-2" /> Enrich Lead Data</>
                  )}
                </Button>
                {enrichData && (
                  <div className="glass rounded-lg p-3 space-y-2">
                    <p className="text-xs text-white/40 uppercase tracking-wider">Enriched Profile</p>
                    {enrichData.enriched_profile && (
                      <>
                        {enrichData.enriched_profile.likely_title && (
                          <p className="text-sm text-white/70"><span className="text-white/40">Title:</span> {enrichData.enriched_profile.likely_title}</p>
                        )}
                        {enrichData.enriched_profile.likely_industry && (
                          <p className="text-sm text-white/70"><span className="text-white/40">Industry:</span> {enrichData.enriched_profile.likely_industry}</p>
                        )}
                        {enrichData.enriched_profile.franchise_readiness_score && (
                          <p className="text-sm text-white/70"><span className="text-white/40">Readiness:</span> {enrichData.enriched_profile.franchise_readiness_score}/100</p>
                        )}
                        {enrichData.enriched_profile.business_signals?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {enrichData.enriched_profile.business_signals.map((s, i) => (
                              <Badge key={i} variant="outline" className="text-[10px] border-violet-400/20 text-violet-300">{s}</Badge>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                    <p className="text-[10px] text-white/30 mt-2">
                      Quality: {enrichData.data_quality} | Confidence: {enrichData.confidence}
                    </p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
