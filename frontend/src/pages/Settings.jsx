import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Separator } from '../components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Switch } from '../components/ui/switch';
import { toast } from 'sonner';
import {
  Settings as SettingsIcon, User, Bell, Sparkles, Plus, Trash2,
  Mail, MessageSquare, Globe, Key, Link2, ExternalLink, Shield,
  CheckCircle, XCircle, AlertCircle, RefreshCw, Eye, EyeOff, Copy
} from 'lucide-react';

export default function Settings() {
  const { API, user, getAuthHeaders } = useApp();
  const [searchParams] = useSearchParams();
  const [samples, setSamples] = useState([]);
  const [newSample, setNewSample] = useState('');
  const [newContext, setNewContext] = useState('');
  const [integrations, setIntegrations] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testingTwilio, setTestingTwilio] = useState(false);

  // Integration form state
  const [oauthBaseUrl, setOauthBaseUrl] = useState('');
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [googleRedirectUri, setGoogleRedirectUri] = useState('');
  const [msClientId, setMsClientId] = useState('');
  const [msClientSecret, setMsClientSecret] = useState('');
  const [msTenantId, setMsTenantId] = useState('common');
  const [msRedirectUri, setMsRedirectUri] = useState('');
  const [twilioSid, setTwilioSid] = useState('');
  const [twilioToken, setTwilioToken] = useState('');
  const [twilioNumber, setTwilioNumber] = useState('');
  const [apolloKey, setApolloKey] = useState('');
  const [clearbitKey, setClearbitKey] = useState('');
  const [showSecrets, setShowSecrets] = useState({});

  // Check for OAuth callback params
  useEffect(() => {
    const oauthSuccess = searchParams.get('oauth_success');
    const oauthError = searchParams.get('oauth_error');
    if (oauthSuccess) {
      toast.success(`${oauthSuccess} account connected successfully!`);
      window.history.replaceState({}, '', '/settings');
    }
    if (oauthError) {
      toast.error(`OAuth error: ${decodeURIComponent(oauthError)}`);
      window.history.replaceState({}, '', '/settings');
    }
  }, [searchParams]);

  const fetchSamples = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/writing-samples`);
      const data = await res.json();
      setSamples(data.samples || []);
    } catch (e) { console.error(e); }
  }, [API]);

  const fetchIntegrations = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/settings/integrations`, { headers: getAuthHeaders() });
      const data = await res.json();
      const s = data.settings;
      setIntegrations(s);

      // Populate form fields
      setOauthBaseUrl(s.oauth_redirect_base_url || '');
      setGoogleClientId(s.google?.client_id || '');
      setGoogleClientSecret(s.google?.client_secret === '***configured***' ? '***configured***' : '');
      setGoogleRedirectUri(s.google?.redirect_uri || '');
      setMsClientId(s.microsoft?.client_id || '');
      setMsClientSecret(s.microsoft?.client_secret === '***configured***' ? '***configured***' : '');
      setMsTenantId(s.microsoft?.tenant_id || 'common');
      setMsRedirectUri(s.microsoft?.redirect_uri || '');
      setTwilioSid(s.twilio?.account_sid || '');
      setTwilioToken(s.twilio?.auth_token === '***configured***' ? '***configured***' : '');
      setTwilioNumber(s.twilio?.from_number || '');
      setApolloKey(s.apollo?.api_key === '***configured***' ? '***configured***' : '');
      setClearbitKey(s.clearbit?.api_key === '***configured***' ? '***configured***' : '');
    } catch (e) { console.error(e); }
  }, [API]);

  useEffect(() => {
    fetchSamples();
    fetchIntegrations();
  }, [fetchSamples, fetchIntegrations]);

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

  const handleSaveIntegrations = async (section) => {
    setSaving(true);
    try {
      const payload = {};
      
      if (section === 'oauth_base' || section === 'all') {
        payload.oauth_redirect_base_url = oauthBaseUrl;
      }
      if (section === 'google' || section === 'all') {
        payload.google = {
          client_id: googleClientId,
          client_secret: googleClientSecret,
          redirect_uri: googleRedirectUri
        };
      }
      if (section === 'microsoft' || section === 'all') {
        payload.microsoft = {
          client_id: msClientId,
          client_secret: msClientSecret,
          tenant_id: msTenantId,
          redirect_uri: msRedirectUri
        };
      }
      if (section === 'twilio' || section === 'all') {
        payload.twilio = {
          account_sid: twilioSid,
          auth_token: twilioToken,
          from_number: twilioNumber
        };
      }
      if (section === 'apollo' || section === 'all') {
        payload.apollo = { api_key: apolloKey };
      }
      if (section === 'clearbit' || section === 'all') {
        payload.clearbit = { api_key: clearbitKey };
      }

      const res = await fetch(`${API}/api/settings/integrations`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (res.ok) {
        toast.success('Settings saved!');
        fetchIntegrations();
      } else {
        toast.error('Failed to save settings');
      }
    } catch (e) {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGoogle = async () => {
    // First save credentials
    await handleSaveIntegrations('google');
    
    try {
      const res = await fetch(`${API}/api/oauth/google/start`);
      const data = await res.json();
      if (data.auth_url) {
        toast.info(data.instructions, { duration: 10000 });
        window.open(data.auth_url, '_blank');
      } else {
        toast.error(data.detail || 'Failed to start OAuth flow');
      }
    } catch (e) {
      toast.error('Failed to initiate Google OAuth');
    }
  };

  const handleDisconnectGoogle = async () => {
    try {
      await fetch(`${API}/api/oauth/google/disconnect`, { method: 'POST' });
      toast.success('Google disconnected');
      fetchIntegrations();
    } catch (e) {
      toast.error('Failed to disconnect');
    }
  };

  const handleConnectMicrosoft = async () => {
    await handleSaveIntegrations('microsoft');
    
    try {
      const res = await fetch(`${API}/api/oauth/microsoft/start`);
      const data = await res.json();
      if (data.auth_url) {
        toast.info(data.instructions, { duration: 10000 });
        window.open(data.auth_url, '_blank');
      } else {
        toast.error(data.detail || 'Failed to start OAuth flow');
      }
    } catch (e) {
      toast.error('Failed to initiate Microsoft OAuth');
    }
  };

  const handleDisconnectMicrosoft = async () => {
    try {
      await fetch(`${API}/api/oauth/microsoft/disconnect`, { method: 'POST' });
      toast.success('Microsoft disconnected');
      fetchIntegrations();
    } catch (e) {
      toast.error('Failed to disconnect');
    }
  };

  const handleTestTwilio = async () => {
    setTestingTwilio(true);
    try {
      const res = await fetch(`${API}/api/sms/test-connection`, { method: 'POST' });
      const data = await res.json();
      if (data.connected) {
        toast.success(`Twilio connected: ${data.message}`);
      } else {
        toast.error(`Twilio test failed: ${data.message}`);
      }
    } catch (e) {
      toast.error('Twilio test failed');
    } finally {
      setTestingTwilio(false);
    }
  };

  const oauthStatus = integrations?.oauth_status || {};
  const googleConnected = oauthStatus.google?.connected || false;
  const msConnected = oauthStatus.microsoft?.connected || false;
  const effectiveGoogleRedirect = oauthStatus.google?.redirect_uri || 'Not configured';
  const effectiveMsRedirect = oauthStatus.microsoft?.redirect_uri || 'Not configured';

  const toggleSecret = (key) => setShowSecrets(prev => ({ ...prev, [key]: !prev[key] }));

  const SecretInput = ({ id, value, onChange, placeholder }) => (
    <div className="relative">
      <Input
        data-testid={`integration-${id}`}
        type={showSecrets[id] ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="bg-black/20 border-white/10 text-white pr-10"
      />
      <button
        onClick={() => toggleSecret(id)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
      >
        {showSecrets[id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );

  return (
    <div data-testid="settings-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Settings</h1>
        <p className="text-sm text-white/50 mt-1">Profile, integrations, and voice training</p>
      </div>

      <Tabs defaultValue="integrations" className="max-w-4xl">
        <TabsList className="bg-black/20 border border-white/10 mb-6">
          <TabsTrigger value="integrations" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <Link2 className="w-4 h-4 mr-2" /> Integrations
          </TabsTrigger>
          <TabsTrigger value="voice" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <Sparkles className="w-4 h-4 mr-2" /> Voice Training
          </TabsTrigger>
          <TabsTrigger value="profile" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <User className="w-4 h-4 mr-2" /> Profile
          </TabsTrigger>
        </TabsList>

        {/* ==================== INTEGRATIONS TAB ==================== */}
        <TabsContent value="integrations" className="space-y-6">
          
          {/* OAuth Redirect Base URL */}
          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Globe className="w-4 h-4" /> OAuth Redirect Base URL
            </h3>
            <p className="text-xs text-white/40 mb-3">
              Base URL for OAuth callbacks. This forms the redirect URI: <code className="text-cyan-400/70">{'{base_url}'}/api/oauth/{'{provider}'}/callback</code>
            </p>
            <div className="flex gap-2">
              <Input
                data-testid="oauth-redirect-base-url"
                value={oauthBaseUrl}
                onChange={(e) => setOauthBaseUrl(e.target.value)}
                placeholder="e.g., https://your-app.com or http://localhost:49152"
                className="bg-black/20 border-white/10 text-white flex-1"
              />
              <Button
                onClick={() => handleSaveIntegrations('oauth_base')}
                disabled={saving}
                className="bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30 border border-cyan-400/20"
              >
                Save
              </Button>
            </div>
            <p className="text-[10px] text-white/25 mt-2">
              Default: http://localhost:49152. Override per-provider below if needed.
            </p>
          </div>

          {/* Google OAuth */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-semibold text-white/80">Google (Gmail)</h3>
              </div>
              <Badge variant="outline" className={`text-[10px] ${googleConnected ? 'border-green-400/30 text-green-400' : 'border-yellow-400/30 text-yellow-400'}`}>
                {googleConnected ? <><CheckCircle className="w-3 h-3 mr-1" /> Connected</> : <><AlertCircle className="w-3 h-3 mr-1" /> Not Connected</>}
              </Badge>
            </div>
            {googleConnected && oauthStatus.google?.email && (
              <div className="mb-3 p-2 rounded-lg bg-green-400/10 border border-green-400/20">
                <p className="text-xs text-green-400">Connected as: <strong>{oauthStatus.google.email}</strong></p>
              </div>
            )}
            <p className="text-xs text-white/40 mb-3">
              Connect Gmail to monitor your inbox for franchise inquiries. Scopes: read, send, labels, modify.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-white/50 mb-1 block">Client ID</label>
                <Input data-testid="google-client-id" value={googleClientId} onChange={(e) => setGoogleClientId(e.target.value)} placeholder="Your Google OAuth Client ID" className="bg-black/20 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Client Secret</label>
                <SecretInput id="google-secret" value={googleClientSecret} onChange={(e) => setGoogleClientSecret(e.target.value)} placeholder="Your Google OAuth Client Secret" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Custom Redirect URI <span className="text-white/25">(optional - overrides base URL)</span></label>
                <Input data-testid="google-redirect-uri" value={googleRedirectUri} onChange={(e) => setGoogleRedirectUri(e.target.value)} placeholder="Leave blank to use base URL" className="bg-black/20 border-white/10 text-white" />
              </div>
              <div className="p-3 rounded-lg bg-blue-400/5 border border-blue-400/15">
                <p className="text-xs text-blue-300 mb-1 font-medium">Current Redirect URI:</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs text-blue-400/80 font-mono break-all">{effectiveGoogleRedirect}</code>
                  <button onClick={() => { navigator.clipboard.writeText(effectiveGoogleRedirect); toast.success('Copied!'); }} className="text-white/30 hover:text-cyan-400 flex-shrink-0">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-white/30 mt-1.5">
                  Add this EXACT URI in Google Cloud Console: APIs & Services {'>'} Credentials {'>'} OAuth 2.0 Client ID {'>'} Authorized redirect URIs
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Button onClick={() => handleSaveIntegrations('google')} disabled={saving} variant="outline" className="border-white/10 text-white/60 text-xs">
                Save Credentials
              </Button>
              {googleConnected ? (
                <Button onClick={handleDisconnectGoogle} variant="outline" className="border-red-400/30 text-red-400 text-xs hover:bg-red-400/10">
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Disconnect
                </Button>
              ) : (
                <Button onClick={handleConnectGoogle} disabled={!googleClientId} className="bg-blue-500/90 text-white hover:bg-blue-400 text-xs">
                  <ExternalLink className="w-3.5 h-3.5 mr-1" /> Connect Google
                </Button>
              )}
            </div>
          </div>

          {/* Microsoft OAuth */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-500" />
                <h3 className="text-sm font-semibold text-white/80">Microsoft (Outlook)</h3>
              </div>
              <Badge variant="outline" className={`text-[10px] ${msConnected ? 'border-green-400/30 text-green-400' : 'border-yellow-400/30 text-yellow-400'}`}>
                {msConnected ? <><CheckCircle className="w-3 h-3 mr-1" /> Connected</> : <><AlertCircle className="w-3 h-3 mr-1" /> Not Connected</>}
              </Badge>
            </div>
            {msConnected && oauthStatus.microsoft?.email && (
              <div className="mb-3 p-2 rounded-lg bg-green-400/10 border border-green-400/20">
                <p className="text-xs text-green-400">Connected as: <strong>{oauthStatus.microsoft.email}</strong></p>
              </div>
            )}
            <p className="text-xs text-white/40 mb-3">
              Connect Microsoft 365/Outlook for email integration. Scopes: Mail.Read, Mail.Send, Mail.ReadWrite.
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Client ID</label>
                  <Input data-testid="ms-client-id" value={msClientId} onChange={(e) => setMsClientId(e.target.value)} placeholder="Azure App Client ID" className="bg-black/20 border-white/10 text-white" />
                </div>
                <div>
                  <label className="text-xs text-white/50 mb-1 block">Tenant ID</label>
                  <Input data-testid="ms-tenant-id" value={msTenantId} onChange={(e) => setMsTenantId(e.target.value)} placeholder="common" className="bg-black/20 border-white/10 text-white" />
                </div>
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Client Secret</label>
                <SecretInput id="ms-secret" value={msClientSecret} onChange={(e) => setMsClientSecret(e.target.value)} placeholder="Azure App Client Secret" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Custom Redirect URI <span className="text-white/25">(optional)</span></label>
                <Input data-testid="ms-redirect-uri" value={msRedirectUri} onChange={(e) => setMsRedirectUri(e.target.value)} placeholder="Leave blank to use base URL" className="bg-black/20 border-white/10 text-white" />
              </div>
              <div className="p-3 rounded-lg bg-blue-400/5 border border-blue-400/15">
                <p className="text-xs text-blue-300 mb-1 font-medium">Current Redirect URI:</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs text-blue-400/80 font-mono break-all">{effectiveMsRedirect}</code>
                  <button onClick={() => { navigator.clipboard.writeText(effectiveMsRedirect); toast.success('Copied!'); }} className="text-white/30 hover:text-cyan-400 flex-shrink-0">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-white/30 mt-1.5">
                  Add this EXACT URI in Azure Portal: App Registrations {'>'} Authentication {'>'} Platform configurations {'>'} Redirect URIs
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Button onClick={() => handleSaveIntegrations('microsoft')} disabled={saving} variant="outline" className="border-white/10 text-white/60 text-xs">
                Save Credentials
              </Button>
              {msConnected ? (
                <Button onClick={handleDisconnectMicrosoft} variant="outline" className="border-red-400/30 text-red-400 text-xs hover:bg-red-400/10">
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Disconnect
                </Button>
              ) : (
                <Button onClick={handleConnectMicrosoft} disabled={!msClientId} className="bg-blue-600/90 text-white hover:bg-blue-500 text-xs">
                  <ExternalLink className="w-3.5 h-3.5 mr-1" /> Connect Microsoft
                </Button>
              )}
            </div>
          </div>

          {/* Twilio SMS */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-green-400" />
                <h3 className="text-sm font-semibold text-white/80">Twilio (SMS)</h3>
              </div>
              <Badge variant="outline" className={`text-[10px] ${twilioSid ? 'border-green-400/30 text-green-400' : 'border-yellow-400/30 text-yellow-400'}`}>
                {twilioSid ? 'Configured' : 'Not Configured'}
              </Badge>
            </div>
            <p className="text-xs text-white/40 mb-3">
              Send automated and manual SMS. Stage-triggered follow-ups and one-off texts.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-white/50 mb-1 block">Account SID</label>
                <Input data-testid="twilio-sid" value={twilioSid} onChange={(e) => setTwilioSid(e.target.value)} placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" className="bg-black/20 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Auth Token</label>
                <SecretInput id="twilio-token" value={twilioToken} onChange={(e) => setTwilioToken(e.target.value)} placeholder="Your Twilio Auth Token" />
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">From Number</label>
                <Input data-testid="twilio-number" value={twilioNumber} onChange={(e) => setTwilioNumber(e.target.value)} placeholder="+1234567890" className="bg-black/20 border-white/10 text-white" />
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Button onClick={() => handleSaveIntegrations('twilio')} disabled={saving} variant="outline" className="border-white/10 text-white/60 text-xs">
                Save
              </Button>
              <Button onClick={handleTestTwilio} disabled={testingTwilio || !twilioSid} variant="outline" className="border-green-400/20 text-green-400 text-xs hover:bg-green-400/10">
                {testingTwilio ? <><RefreshCw className="w-3.5 h-3.5 mr-1 animate-spin" /> Testing...</> : 'Test Connection'}
              </Button>
            </div>
          </div>

          {/* Data Enrichment */}
          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Globe className="w-4 h-4" /> Data Enrichment
            </h3>
            <p className="text-xs text-white/40 mb-4">
              Add API keys for lead enrichment providers. Both are optional — AI fallback is always available.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm text-white/70 font-medium">Apollo.io</h4>
                  <Badge variant="outline" className={`text-[10px] ${integrations?.apollo?.connected ? 'border-green-400/30 text-green-400' : 'border-white/15 text-white/40'}`}>
                    {integrations?.apollo?.connected ? 'Connected' : 'Not Connected'}
                  </Badge>
                </div>
                <SecretInput id="apollo-key" value={apolloKey} onChange={(e) => setApolloKey(e.target.value)} placeholder="Apollo.io API Key" />
                <Button onClick={() => handleSaveIntegrations('apollo')} disabled={saving} variant="outline" className="border-white/10 text-white/60 text-xs w-full">
                  Save Apollo Key
                </Button>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm text-white/70 font-medium">Clearbit</h4>
                  <Badge variant="outline" className={`text-[10px] ${integrations?.clearbit?.connected ? 'border-green-400/30 text-green-400' : 'border-white/15 text-white/40'}`}>
                    {integrations?.clearbit?.connected ? 'Connected' : 'Not Connected'}
                  </Badge>
                </div>
                <SecretInput id="clearbit-key" value={clearbitKey} onChange={(e) => setClearbitKey(e.target.value)} placeholder="Clearbit API Key" />
                <Button onClick={() => handleSaveIntegrations('clearbit')} disabled={saving} variant="outline" className="border-white/10 text-white/60 text-xs w-full">
                  Save Clearbit Key
                </Button>
              </div>
            </div>
            <div className="mt-4 p-3 rounded-lg bg-violet-400/5 border border-violet-400/15">
              <p className="text-xs text-violet-300">
                AI Fallback is always active. When neither Apollo nor Clearbit is configured, the AI will generate estimated enrichment data based on available lead information.
              </p>
            </div>
          </div>
        </TabsContent>

        {/* ==================== VOICE TRAINING TAB ==================== */}
        <TabsContent value="voice" className="space-y-6">
          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" /> Voice Training
            </h3>
            <p className="text-xs text-white/40 mb-4">
              Add writing samples so the AI can match your communication style when drafting responses. The more samples, the better the voice matching.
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
        </TabsContent>

        {/* ==================== PROFILE TAB ==================== */}
        <TabsContent value="profile" className="space-y-6">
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

          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Bell className="w-4 h-4" /> Notifications
            </h3>
            <div className="space-y-3">
              {[
                { label: 'New Lead Alerts', desc: 'Get notified when new leads are created', on: true },
                { label: 'Stage Changes', desc: 'Notify when leads move between stages', on: true },
                { label: 'Auto-Draft Replies', desc: 'AI automatically drafts replies for new inquiries', on: true },
                { label: 'Inbox Processing', desc: 'Notify when emails are auto-processed', on: true },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white/80">{item.label}</p>
                    <p className="text-xs text-white/40">{item.desc}</p>
                  </div>
                  <Badge className={`${item.on ? 'bg-green-400/20 text-green-400 border-green-400/30' : 'bg-white/5 text-white/30 border-white/10'}`}>
                    {item.on ? 'On' : 'Off'}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
