import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../App';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import {
  Search, Users, Mail, Phone, MapPin, Star, Filter, ArrowUpDown,
  ChevronRight, Sparkles, Globe, Building2
} from 'lucide-react';

export default function Contacts() {
  const { API, activeBrand, brands } = useApp();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterBrand, setFilterBrand] = useState('all');
  const [filterStage, setFilterStage] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [sortBy, setSortBy] = useState('updated_at');

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterBrand !== 'all') params.set('brand_id', filterBrand);
      if (filterStage !== 'all') params.set('stage', filterStage);
      if (filterSource !== 'all') params.set('source', filterSource);
      if (search) params.set('search', search);
      params.set('sort_by', sortBy);
      params.set('limit', 100);
      const res = await fetch(`${API}/api/contacts?${params}`);
      const data = await res.json();
      setContacts(data.contacts || []);
      setTotal(data.total || 0);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API, filterBrand, filterStage, filterSource, search, sortBy]);

  useEffect(() => { fetchContacts(); }, [fetchContacts]);

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-emerald-400';
    if (score >= 60) return 'text-cyan-400';
    if (score >= 40) return 'text-amber-400';
    return 'text-red-400';
  };

  const getStageColor = (stage) => {
    const colors = {
      new_inquiry: '#00F0FF', qualified: '#2E84FF', discovery: '#AA78FF',
      under_review: '#FFB347', negotiation: '#FF6B6B', closed_won: '#2BC48A', closed_lost: '#6B7280'
    };
    return colors[stage] || '#00F0FF';
  };

  const allStages = activeBrand?.pipeline_stages || [
    { id: 'new_inquiry', name: 'New Inquiry' }, { id: 'qualified', name: 'Qualified' },
    { id: 'discovery', name: 'Discovery' }, { id: 'under_review', name: 'Under Review' },
    { id: 'negotiation', name: 'Negotiation' }, { id: 'closed_won', name: 'Closed Won' },
    { id: 'closed_lost', name: 'Closed Lost' }
  ];

  return (
    <div data-testid="contacts-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Contacts</h1>
          <p className="text-sm text-white/40 mt-1">{total} total contacts across all brands</p>
        </div>
        <Button onClick={() => navigate('/')} variant="outline" className="border-white/10 text-white/50 text-xs">
          <Building2 className="w-3.5 h-3.5 mr-1.5" /> Pipeline View
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-[350px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
          <Input
            data-testid="contacts-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, company, location..."
            className="pl-9 bg-black/20 border-white/10 text-white placeholder:text-white/25 h-9"
          />
        </div>
        <Select value={filterBrand} onValueChange={setFilterBrand}>
          <SelectTrigger className="w-40 bg-black/20 border-white/10 text-white text-xs h-9"><SelectValue placeholder="Brand" /></SelectTrigger>
          <SelectContent className="bg-[#080C16] border-white/10">
            <SelectItem value="all" className="text-white/70">All Brands</SelectItem>
            {brands.map(b => <SelectItem key={b.id} value={b.id} className="text-white/70">{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStage} onValueChange={setFilterStage}>
          <SelectTrigger className="w-40 bg-black/20 border-white/10 text-white text-xs h-9"><SelectValue placeholder="Stage" /></SelectTrigger>
          <SelectContent className="bg-[#080C16] border-white/10">
            <SelectItem value="all" className="text-white/70">All Stages</SelectItem>
            {allStages.map(s => <SelectItem key={s.id} value={s.id} className="text-white/70">{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-40 bg-black/20 border-white/10 text-white text-xs h-9"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-[#080C16] border-white/10">
            <SelectItem value="updated_at" className="text-white/70">Last Updated</SelectItem>
            <SelectItem value="created_at" className="text-white/70">Created</SelectItem>
            <SelectItem value="score" className="text-white/70">Score</SelectItem>
            <SelectItem value="last_name" className="text-white/70">Name</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs text-white/25 ml-auto tabular-nums">{contacts.length} shown</span>
      </div>

      {/* Contacts Table */}
      <div className="glass rounded-xl overflow-hidden">
        <ScrollArea className="max-h-[calc(100vh-260px)]">
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-white/40">Name</TableHead>
                <TableHead className="text-white/40">Email</TableHead>
                <TableHead className="text-white/40">Company</TableHead>
                <TableHead className="text-white/40">Location</TableHead>
                <TableHead className="text-white/40">Stage</TableHead>
                <TableHead className="text-white/40 text-center">Score</TableHead>
                <TableHead className="text-white/40">Source</TableHead>
                <TableHead className="text-white/40">Last Touch</TableHead>
                <TableHead className="text-white/40 w-8"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.map((c, i) => (
                <TableRow
                  key={c.id}
                  data-testid={`contact-row-${c.id}`}
                  onClick={() => navigate(`/contacts/${c.id}`)}
                  className="border-white/3 hover:bg-white/3 cursor-pointer transition-colors duration-150 group"
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400/15 to-pink-500/10 flex items-center justify-center text-[10px] font-bold text-white/50">
                        {(c.first_name?.[0] || '')}{(c.last_name?.[0] || '')}
                      </div>
                      <span className="text-white/80 text-sm">{c.first_name} {c.last_name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-white/45 text-xs">{c.email}</TableCell>
                  <TableCell className="text-white/45 text-xs">{c.company}</TableCell>
                  <TableCell className="text-white/35 text-xs">{c.location}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[9px] py-0" style={{ borderColor: getStageColor(c.stage) + '40', color: getStageColor(c.stage) }}>
                      {c.stage?.replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={`text-xs font-mono font-bold tabular-nums ${getScoreColor(c.score)}`}>{c.score}</span>
                  </TableCell>
                  <TableCell className="text-white/30 text-[10px]">{c.source}</TableCell>
                  <TableCell className="text-white/25 text-[10px] font-mono tabular-nums">
                    {c.last_touchpoint ? new Date(c.last_touchpoint).toLocaleDateString() : '-'}
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="w-3.5 h-3.5 text-white/15 group-hover:text-cyan-400/50 transition-colors" />
                  </TableCell>
                </TableRow>
              ))}
              {contacts.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-white/25">
                    <Users className="w-10 h-10 mx-auto mb-3 text-white/10" />
                    <p>No contacts found</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </div>
    </div>
  );
}
