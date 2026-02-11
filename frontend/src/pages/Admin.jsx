import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Plus, Shield, Users, Key, Trash2, Copy, Eye, EyeOff, FileText, Activity, AlertTriangle, CheckCircle, Info } from 'lucide-react';

export default function Admin() {
  const { API, getAuthHeaders } = useApp();
  const [users, setUsers] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditStats, setAuditStats] = useState(null);
  const [auditFilter, setAuditFilter] = useState({ action: '', severity: '', days: 30 });
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createKeyOpen, setCreateKeyOpen] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'rep' });
  const [keyForm, setKeyForm] = useState({ name: '', permissions: ['read', 'write'] });
  const [showKeys, setShowKeys] = useState({});

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/admin/users`, { headers: getAuthHeaders() });
      if (res.ok) { const data = await res.json(); setUsers(data.users || []); }
    } catch (e) { console.error(e); }
  }, [API, getAuthHeaders]);

  const fetchApiKeys = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/api-keys`, { headers: getAuthHeaders() });
      if (res.ok) { const data = await res.json(); setApiKeys(data.api_keys || []); }
    } catch (e) { console.error(e); }
  }, [API, getAuthHeaders]);

  const fetchAuditLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (auditFilter.action) params.set('action', auditFilter.action);
      if (auditFilter.severity) params.set('severity', auditFilter.severity);
      params.set('days', auditFilter.days);
      params.set('limit', 100);
      const res = await fetch(`${API}/api/audit/logs?${params}`, { headers: getAuthHeaders() });
      if (res.ok) { const data = await res.json(); setAuditLogs(data.logs || []); setAuditTotal(data.total || 0); }
    } catch (e) { console.error(e); }
  }, [API, auditFilter, getAuthHeaders]);

  const fetchAuditStats = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/audit/stats?days=30`, { headers: getAuthHeaders() });
      if (res.ok) { const data = await res.json(); setAuditStats(data.stats); }
    } catch (e) { console.error(e); }
  }, [API, getAuthHeaders]);

  useEffect(() => { fetchUsers(); fetchApiKeys(); fetchAuditLogs(); fetchAuditStats(); }, [fetchUsers, fetchApiKeys, fetchAuditLogs, fetchAuditStats]);

  const handleCreateUser = async () => {
    try {
      const res = await fetch(`${API}/api/admin/users`, {
        method: 'POST', headers: getAuthHeaders(),
        body: JSON.stringify(userForm)
      });
      if (res.ok) { toast.success('User created'); setCreateUserOpen(false); setUserForm({ name: '', email: '', password: '', role: 'rep' }); fetchUsers(); }
      else { const err = await res.json(); toast.error(err.detail || 'Failed'); }
    } catch (e) { toast.error('Failed'); }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete user?')) return;
    await fetch(`${API}/api/admin/users/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    toast.success('User deleted'); fetchUsers();
  };

  const handleCreateApiKey = async () => {
    try {
      const res = await fetch(`${API}/api/api-keys`, {
        method: 'POST', headers: getAuthHeaders(),
        body: JSON.stringify(keyForm)
      });
      const data = await res.json();
      toast.success(`API Key created: ${data.api_key.key}`);
      setCreateKeyOpen(false); setKeyForm({ name: '', permissions: ['read', 'write'] }); fetchApiKeys();
    } catch (e) { toast.error('Failed'); }
  };

  const handleDeleteKey = async (id) => {
    if (!window.confirm('Delete this API key?')) return;
    await fetch(`${API}/api/api-keys/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    toast.success('Key deleted'); fetchApiKeys();
  };

  const severityIcon = (sev) => {
    switch(sev) {
      case 'warning': return <AlertTriangle className="w-3 h-3 text-amber-400" />;
      case 'error': return <AlertTriangle className="w-3 h-3 text-red-400" />;
      case 'info': return <Info className="w-3 h-3 text-cyan-400" />;
      default: return <CheckCircle className="w-3 h-3 text-white/30" />;
    }
  };

  return (
    <div data-testid="admin-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Admin Center</h1>
        <p className="text-sm text-white/40 mt-1">Manage users, API keys, integrations, and audit logs</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="bg-black/20 border border-white/10 mb-6">
          <TabsTrigger value="users" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400"><Users className="w-4 h-4 mr-2" /> Team</TabsTrigger>
          <TabsTrigger value="api-keys" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400"><Key className="w-4 h-4 mr-2" /> API Keys</TabsTrigger>
          <TabsTrigger value="audit" className="data-[state=active]:bg-pink-400/10 data-[state=active]:text-pink-400"><FileText className="w-4 h-4 mr-2" /> Audit Log</TabsTrigger>
        </TabsList>

        {/* USERS TAB */}
        <TabsContent value="users">
          <div className="flex justify-end mb-4">
            <Button onClick={() => setCreateUserOpen(true)} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" /> Add User
            </Button>
          </div>
          <div className="glass rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-white/6 hover:bg-transparent">
                  <TableHead className="text-white/40">Name</TableHead>
                  <TableHead className="text-white/40">Email</TableHead>
                  <TableHead className="text-white/40">Role</TableHead>
                  <TableHead className="text-white/40">Joined</TableHead>
                  <TableHead className="text-white/40 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map(u => (
                  <TableRow key={u.id} className="border-white/4 hover:bg-white/2">
                    <TableCell className="text-white/80 font-medium">{u.name}</TableCell>
                    <TableCell className="text-white/50 text-sm">{u.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-[10px] ${
                        u.role === 'admin' ? 'border-pink-500/30 text-pink-400' :
                        u.role === 'manager' ? 'border-cyan-400/30 text-cyan-400' :
                        'border-white/12 text-white/40'
                      }`}>{u.role}</Badge>
                    </TableCell>
                    <TableCell className="text-white/35 text-xs font-mono tabular-nums">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteUser(u.id)} className="text-white/25 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* API KEYS TAB */}
        <TabsContent value="api-keys">
          <div className="mb-4">
            <p className="text-sm text-white/40 mb-4">API keys for Claude Bot and external integrations. Rate limited to 30 req/min, 500 req/hr.</p>
            <Button onClick={() => setCreateKeyOpen(true)} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" /> Generate Key
            </Button>
          </div>
          <div className="space-y-3">
            {apiKeys.map(k => (
              <div key={k.id} className="glass rounded-xl p-4 flex items-center justify-between gradient-border">
                <div>
                  <p className="text-sm text-white/80 font-medium">{k.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="text-xs text-white/35 font-mono">
                      {showKeys[k.id] ? k.key : k.key?.slice(0, 8) + '...' + k.key?.slice(-4)}
                    </code>
                    <button onClick={() => setShowKeys({...showKeys, [k.id]: !showKeys[k.id]})} className="text-white/25 hover:text-white/50">
                      {showKeys[k.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button onClick={() => { navigator.clipboard.writeText(k.key); toast.success('Copied!'); }} className="text-white/25 hover:text-cyan-400">
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex gap-1 mt-1.5">
                    {k.permissions?.map(p => (
                      <Badge key={p} variant="outline" className="text-[9px] py-0 border-white/8 text-white/25">{p}</Badge>
                    ))}
                    {k.total_requests > 0 && (
                      <Badge variant="outline" className="text-[9px] py-0 border-cyan-400/20 text-cyan-400/50 ml-2">
                        {k.total_requests} requests
                      </Badge>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleDeleteKey(k.id)} className="text-white/25 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {apiKeys.length === 0 && (
              <div className="glass rounded-xl p-8 text-center">
                <Key className="w-8 h-8 text-white/15 mx-auto mb-3" />
                <p className="text-sm text-white/30">No API keys yet. Generate one for Claude Bot access.</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* AUDIT LOG TAB */}
        <TabsContent value="audit">
          {/* Stats */}
          {auditStats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="glass rounded-lg p-3">
                <p className="text-[10px] text-white/30 uppercase tracking-wider">Total Events</p>
                <p className="text-xl font-bold text-cyan-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{auditStats.total_events}</p>
              </div>
              <div className="glass rounded-lg p-3">
                <p className="text-[10px] text-white/30 uppercase tracking-wider">Warnings</p>
                <p className="text-xl font-bold text-amber-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{auditStats.severity_breakdown?.warning || 0}</p>
              </div>
              <div className="glass rounded-lg p-3">
                <p className="text-[10px] text-white/30 uppercase tracking-wider">Top Action</p>
                <p className="text-sm font-medium text-white/60 truncate">{Object.keys(auditStats.action_breakdown || {})[0] || 'None'}</p>
              </div>
              <div className="glass rounded-lg p-3">
                <p className="text-[10px] text-white/30 uppercase tracking-wider">Active Users</p>
                <p className="text-xl font-bold text-pink-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{auditStats.top_users?.length || 0}</p>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <Select value={auditFilter.severity || 'all'} onValueChange={(v) => setAuditFilter({...auditFilter, severity: v === 'all' ? '' : v})}>
              <SelectTrigger className="w-36 bg-black/20 border-white/10 text-white text-xs h-8"><SelectValue placeholder="Severity" /></SelectTrigger>
              <SelectContent className="bg-[#080C16] border-white/10">
                <SelectItem value="all" className="text-white/70">All</SelectItem>
                <SelectItem value="info" className="text-white/70">Info</SelectItem>
                <SelectItem value="warning" className="text-white/70">Warning</SelectItem>
                <SelectItem value="error" className="text-white/70">Error</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={auditFilter.action}
              onChange={(e) => setAuditFilter({...auditFilter, action: e.target.value})}
              placeholder="Filter by action..."
              className="bg-black/20 border-white/10 text-white text-xs h-8 w-48"
            />
            <Button onClick={fetchAuditLogs} variant="outline" size="sm" className="border-white/10 text-white/50 text-xs h-8">
              <Activity className="w-3.5 h-3.5 mr-1" /> Refresh
            </Button>
            <span className="text-xs text-white/25 ml-auto">{auditTotal} events</span>
          </div>

          {/* Log Table */}
          <div className="glass rounded-xl overflow-hidden">
            <ScrollArea className="max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/6 hover:bg-transparent">
                    <TableHead className="text-white/40 w-8"></TableHead>
                    <TableHead className="text-white/40">Action</TableHead>
                    <TableHead className="text-white/40">User</TableHead>
                    <TableHead className="text-white/40">Resource</TableHead>
                    <TableHead className="text-white/40">Details</TableHead>
                    <TableHead className="text-white/40">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map(log => (
                    <TableRow key={log.id} className="border-white/3 hover:bg-white/2">
                      <TableCell>{severityIcon(log.severity)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[9px] border-white/10 text-white/50">{log.action}</Badge>
                      </TableCell>
                      <TableCell className="text-white/50 text-xs">{log.user_email}</TableCell>
                      <TableCell className="text-white/35 text-xs">
                        {log.resource_type && <span>{log.resource_type}{log.resource_id ? `:${log.resource_id.slice(0,8)}` : ''}</span>}
                      </TableCell>
                      <TableCell className="text-white/30 text-[11px] max-w-[200px] truncate">
                        {JSON.stringify(log.details || {}).slice(0, 80)}
                      </TableCell>
                      <TableCell className="text-white/25 text-[10px] font-mono tabular-nums whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                  {auditLogs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-white/25">No audit logs yet. Actions will appear as users interact with the system.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </div>
        </TabsContent>
      </Tabs>

      {/* Create User Dialog */}
      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent className="bg-[#080C16] border-white/10 text-white">
          <DialogHeader><DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Add Team Member</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input value={userForm.name} onChange={(e) => setUserForm({...userForm, name: e.target.value})} placeholder="Full Name" className="bg-black/20 border-white/10 text-white" />
            <Input value={userForm.email} onChange={(e) => setUserForm({...userForm, email: e.target.value})} placeholder="Email" className="bg-black/20 border-white/10 text-white" />
            <Input type="password" value={userForm.password} onChange={(e) => setUserForm({...userForm, password: e.target.value})} placeholder="Password" className="bg-black/20 border-white/10 text-white" />
            <Select value={userForm.role} onValueChange={(v) => setUserForm({...userForm, role: v})}>
              <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-[#080C16] border-white/10">
                <SelectItem value="admin" className="text-white/80">Admin — Full access</SelectItem>
                <SelectItem value="manager" className="text-white/80">Manager — Manage brands, leads, reports</SelectItem>
                <SelectItem value="rep" className="text-white/80">Sales Rep — Manage leads, use AI</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateUserOpen(false)} className="border-white/10 text-white/50">Cancel</Button>
            <Button onClick={handleCreateUser} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Key Dialog */}
      <Dialog open={createKeyOpen} onOpenChange={setCreateKeyOpen}>
        <DialogContent className="bg-[#080C16] border-white/10 text-white">
          <DialogHeader><DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Generate API Key</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-white/50 mb-1 block">Key Name</label>
              <Input value={keyForm.name} onChange={(e) => setKeyForm({...keyForm, name: e.target.value})} placeholder="e.g., Claude Bot Access" className="bg-black/20 border-white/10 text-white" />
            </div>
            <div>
              <label className="text-xs text-white/50 mb-1 block">Permissions</label>
              <Select value={keyForm.permissions.join(',')} onValueChange={(v) => setKeyForm({...keyForm, permissions: v.split(',')})}>
                <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-[#080C16] border-white/10">
                  <SelectItem value="read" className="text-white/80">Read Only</SelectItem>
                  <SelectItem value="read,write" className="text-white/80">Read + Write</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-[10px] text-white/25">Rate limit: 30 requests/min, 500/hour. Bot endpoints: /api/bot/*</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateKeyOpen(false)} className="border-white/10 text-white/50">Cancel</Button>
            <Button onClick={handleCreateApiKey} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Generate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
