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
import { Plus, Shield, Users, Key, Trash2, Copy, Eye, EyeOff } from 'lucide-react';

export default function Admin() {
  const { API } = useApp();
  const [users, setUsers] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [integrations, setIntegrations] = useState(null);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createKeyOpen, setCreateKeyOpen] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'rep' });
  const [keyForm, setKeyForm] = useState({ name: '' });
  const [showKeys, setShowKeys] = useState({});

  const fetchUsers = useCallback(async () => {
    const res = await fetch(`${API}/api/admin/users`);
    const data = await res.json();
    setUsers(data.users || []);
  }, [API]);

  const fetchApiKeys = useCallback(async () => {
    const res = await fetch(`${API}/api/api-keys`);
    const data = await res.json();
    setApiKeys(data.api_keys || []);
  }, [API]);

  const fetchIntegrations = useCallback(async () => {
    const res = await fetch(`${API}/api/settings/integrations`);
    const data = await res.json();
    setIntegrations(data.settings);
  }, [API]);

  useEffect(() => {
    fetchUsers();
    fetchApiKeys();
    fetchIntegrations();
  }, [fetchUsers, fetchApiKeys, fetchIntegrations]);

  const handleCreateUser = async () => {
    try {
      const res = await fetch(`${API}/api/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm)
      });
      if (res.ok) {
        toast.success('User created');
        setCreateUserOpen(false);
        setUserForm({ name: '', email: '', password: '', role: 'rep' });
        fetchUsers();
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Failed');
      }
    } catch (e) { toast.error('Failed'); }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete user?')) return;
    await fetch(`${API}/api/admin/users/${id}`, { method: 'DELETE' });
    toast.success('User deleted');
    fetchUsers();
  };

  const handleCreateApiKey = async () => {
    try {
      const res = await fetch(`${API}/api/api-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(keyForm)
      });
      const data = await res.json();
      toast.success(`API Key created: ${data.api_key.key}`);
      setCreateKeyOpen(false);
      setKeyForm({ name: '' });
      fetchApiKeys();
    } catch (e) { toast.error('Failed'); }
  };

  const handleDeleteKey = async (id) => {
    if (!window.confirm('Delete this API key?')) return;
    await fetch(`${API}/api/api-keys/${id}`, { method: 'DELETE' });
    toast.success('Key deleted');
    fetchApiKeys();
  };

  return (
    <div data-testid="admin-page">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Admin Center</h1>
        <p className="text-sm text-white/50 mt-1">Manage users, API keys, and integrations</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="bg-black/20 border border-white/10 mb-6">
          <TabsTrigger value="users" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <Users className="w-4 h-4 mr-2" /> Team
          </TabsTrigger>
          <TabsTrigger value="api-keys" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <Key className="w-4 h-4 mr-2" /> API Keys
          </TabsTrigger>
          <TabsTrigger value="integrations" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">
            <Shield className="w-4 h-4 mr-2" /> Integrations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <div className="flex justify-end mb-4">
            <Button onClick={() => setCreateUserOpen(true)} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" /> Add User
            </Button>
          </div>
          <div className="glass rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-white/8 hover:bg-transparent">
                  <TableHead className="text-white/50">Name</TableHead>
                  <TableHead className="text-white/50">Email</TableHead>
                  <TableHead className="text-white/50">Role</TableHead>
                  <TableHead className="text-white/50">Joined</TableHead>
                  <TableHead className="text-white/50 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map(u => (
                  <TableRow key={u.id} className="border-white/5 hover:bg-white/3">
                    <TableCell className="text-white/80 font-medium">{u.name}</TableCell>
                    <TableCell className="text-white/60">{u.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-[10px] ${
                        u.role === 'admin' ? 'border-cyan-400/30 text-cyan-400' :
                        u.role === 'manager' ? 'border-blue-400/30 text-blue-400' :
                        'border-white/15 text-white/50'
                      }`}>{u.role}</Badge>
                    </TableCell>
                    <TableCell className="text-white/40 text-sm font-mono tabular-nums">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteUser(u.id)} className="text-white/30 hover:text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="api-keys">
          <div className="mb-4">
            <p className="text-sm text-white/50 mb-4">API keys for Claude Bot and external integrations. Use these to query CRM data programmatically.</p>
            <Button onClick={() => setCreateKeyOpen(true)} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" /> Generate Key
            </Button>
          </div>
          <div className="space-y-3">
            {apiKeys.map(k => (
              <div key={k.id} className="glass rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm text-white/80 font-medium">{k.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="text-xs text-white/40 font-mono">
                      {showKeys[k.id] ? k.key : k.key?.slice(0, 8) + '...' + k.key?.slice(-4)}
                    </code>
                    <button onClick={() => setShowKeys({...showKeys, [k.id]: !showKeys[k.id]})} className="text-white/30 hover:text-white/50">
                      {showKeys[k.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button onClick={() => { navigator.clipboard.writeText(k.key); toast.success('Copied!'); }} className="text-white/30 hover:text-cyan-400">
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex gap-1 mt-1">
                    {k.permissions?.map(p => (
                      <Badge key={p} variant="outline" className="text-[10px] py-0 border-white/10 text-white/30">{p}</Badge>
                    ))}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleDeleteKey(k.id)} className="text-white/30 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {apiKeys.length === 0 && (
              <div className="glass rounded-xl p-8 text-center">
                <Key className="w-8 h-8 text-white/20 mx-auto mb-3" />
                <p className="text-sm text-white/40">No API keys yet. Generate one for Claude Bot access.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="integrations">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { name: 'Gmail', key: 'gmail', desc: 'Monitor inbox for franchise inquiries', connected: integrations?.gmail?.connected },
              { name: 'Twilio', key: 'twilio', desc: 'SMS outreach and notifications', connected: integrations?.twilio?.connected },
              { name: 'Apollo.io', key: 'apollo', desc: 'Lead enrichment and prospecting', connected: integrations?.apollo?.connected },
              { name: 'Clearbit', key: 'clearbit', desc: 'Company and contact enrichment', connected: integrations?.clearbit?.connected },
            ].map(integration => (
              <div key={integration.key} className="glass rounded-xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-white">{integration.name}</h3>
                  <Badge variant="outline" className={`text-[10px] ${
                    integration.connected ? 'border-green-400/30 text-green-400' : 'border-yellow-400/30 text-yellow-400'
                  }`}>
                    {integration.connected ? 'Connected' : 'Not Connected'}
                  </Badge>
                </div>
                <p className="text-xs text-white/40 mb-3">{integration.desc}</p>
                <Button variant="outline" size="sm" className="border-white/10 text-white/50 text-xs">
                  Configure
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Create User Dialog */}
      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white">
          <DialogHeader><DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Add Team Member</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input value={userForm.name} onChange={(e) => setUserForm({...userForm, name: e.target.value})} placeholder="Full Name" className="bg-black/20 border-white/10 text-white" />
            <Input value={userForm.email} onChange={(e) => setUserForm({...userForm, email: e.target.value})} placeholder="Email" className="bg-black/20 border-white/10 text-white" />
            <Input type="password" value={userForm.password} onChange={(e) => setUserForm({...userForm, password: e.target.value})} placeholder="Password" className="bg-black/20 border-white/10 text-white" />
            <Select value={userForm.role} onValueChange={(v) => setUserForm({...userForm, role: v})}>
              <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-[#0A1020] border-white/10">
                <SelectItem value="admin" className="text-white/80">Admin</SelectItem>
                <SelectItem value="manager" className="text-white/80">Manager</SelectItem>
                <SelectItem value="rep" className="text-white/80">Sales Rep</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateUserOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button onClick={handleCreateUser} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Key Dialog */}
      <Dialog open={createKeyOpen} onOpenChange={setCreateKeyOpen}>
        <DialogContent className="bg-[#0A1020] border-white/10 text-white">
          <DialogHeader><DialogTitle style={{ fontFamily: 'Space Grotesk' }}>Generate API Key</DialogTitle></DialogHeader>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Key Name</label>
            <Input value={keyForm.name} onChange={(e) => setKeyForm({...keyForm, name: e.target.value})} placeholder="e.g., Claude Bot Access" className="bg-black/20 border-white/10 text-white" />
            <p className="text-xs text-white/30 mt-2">This key will have full read/write access to the Bot API endpoints.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateKeyOpen(false)} className="border-white/10 text-white/60">Cancel</Button>
            <Button onClick={handleCreateApiKey} className="bg-gradient-to-r from-cyan-400 to-pink-500 text-white hover:opacity-90">Generate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
