import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, Users, Target, Activity, Clock, Zap, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid, AreaChart, Area } from 'recharts';

const COLORS = ['#00F0FF', '#FF0080', '#AA78FF', '#2BC48A', '#FFB347', '#FF6B6B', '#4ECDC4'];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="glass rounded-lg p-2.5 px-3 text-xs border border-white/10">
        <p className="text-white/50 mb-0.5">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="font-semibold" style={{ color: p.color }}>{p.name}: {p.value}</p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Reports() {
  const { API, activeBrand, brands } = useApp();
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [pipelineReport, setPipelineReport] = useState(null);
  const [activityReport, setActivityReport] = useState(null);
  const [funnel, setFunnel] = useState(null);
  const [velocity, setVelocity] = useState(null);
  const [teamPerf, setTeamPerf] = useState(null);
  const [responseTime, setResponseTime] = useState(null);
  const [sources, setSources] = useState(null);
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    const brandParam = selectedBrand !== 'all' ? `?brand_id=${selectedBrand}` : '';
    const brandQs = selectedBrand !== 'all' ? `brand_id=${selectedBrand}&` : '';
    try {
      const [pRes, fRes, vRes, tRes, rRes, sRes, trRes] = await Promise.all([
        fetch(`${API}/api/reports/pipeline${brandParam}`),
        fetch(`${API}/api/reports/funnel${brandParam}`),
        fetch(`${API}/api/reports/velocity?${brandQs}days=90`),
        fetch(`${API}/api/reports/team-performance?days=30`),
        fetch(`${API}/api/reports/response-time?${brandQs}days=90`),
        fetch(`${API}/api/reports/sources${brandParam}`),
        fetch(`${API}/api/reports/trends?days=30`)
      ]);
      setPipelineReport((await pRes.json()).report);
      setFunnel((await fRes.json()).funnel);
      setVelocity((await vRes.json()).velocity);
      setTeamPerf((await tRes.json()).performance);
      setResponseTime((await rRes.json()).response_time);
      setSources((await sRes.json()).sources);
      setTrends((await trRes.json()).trends);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API, selectedBrand]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const stageChartData = pipelineReport?.stage_distribution
    ? Object.entries(pipelineReport.stage_distribution).map(([name, count]) => ({ name: name.replace(/_/g, ' '), count }))
    : [];

  const velocityData = velocity
    ? Object.entries(velocity).map(([stage, data]) => ({ stage: stage.replace(/_/g, ' '), avg_days: data.avg_days, count: data.count }))
    : [];

  const sourceData = sources || [];

  const trendData = (trends || []).slice(-14);

  return (
    <div data-testid="reports-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Reports</h1>
          <p className="text-sm text-white/40 mt-1">Pipeline analytics, conversion metrics, and team performance</p>
        </div>
        <Select value={selectedBrand} onValueChange={setSelectedBrand}>
          <SelectTrigger className="w-48 bg-black/20 border-white/10 text-white"><SelectValue placeholder="All Brands" /></SelectTrigger>
          <SelectContent className="bg-[#080C16] border-white/10">
            <SelectItem value="all" className="text-white/70">All Brands</SelectItem>
            {brands.map(b => (<SelectItem key={b.id} value={b.id} className="text-white/70">{b.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="bg-black/20 border border-white/10 mb-6">
          <TabsTrigger value="overview" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Overview</TabsTrigger>
          <TabsTrigger value="funnel" className="data-[state=active]:bg-pink-400/10 data-[state=active]:text-pink-400">Funnel</TabsTrigger>
          <TabsTrigger value="team" className="data-[state=active]:bg-cyan-400/10 data-[state=active]:text-cyan-400">Team</TabsTrigger>
          <TabsTrigger value="activity" className="data-[state=active]:bg-pink-400/10 data-[state=active]:text-pink-400">Activity</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Total Leads', value: pipelineReport?.total_leads || 0, color: '#00F0FF', icon: Users },
              { label: 'New This Month', value: pipelineReport?.new_this_month || 0, color: '#FF0080', icon: TrendingUp },
              { label: 'Avg Score', value: pipelineReport?.avg_score || 0, color: '#AA78FF', icon: Target },
              { label: 'Conversion', value: `${pipelineReport?.conversion_rate || 0}%`, color: '#2BC48A', icon: Zap },
              { label: 'Avg Response', value: responseTime ? `${responseTime.avg_hours}h` : '-', color: '#FFB347', icon: Clock },
            ].map((kpi, i) => (
              <motion.div key={kpi.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                data-testid={`reports-kpi-${kpi.label.toLowerCase().replace(/\s/g, '-')}`}
                className="glass rounded-xl p-4 card-lift gradient-border relative overflow-hidden"
              >
                <kpi.icon className="w-4 h-4 mb-1" style={{ color: kpi.color }} />
                <p className="text-[10px] text-white/30 uppercase tracking-wider">{kpi.label}</p>
                <p className="text-2xl font-bold tabular-nums mt-0.5" style={{ fontFamily: 'Space Grotesk', color: kpi.color }}>{kpi.value}</p>
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pipeline Distribution */}
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Pipeline Distribution</h3>
              {stageChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={stageChartData}>
                    <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {stageChartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} fillOpacity={0.7} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="h-[220px] flex items-center justify-center text-white/20 text-xs">No data</div>}
            </div>

            {/* Lead Sources */}
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Lead Sources</h3>
              {sourceData.length > 0 ? (
                <div className="space-y-2">
                  {sourceData.map((s, i) => (
                    <div key={s.source} className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-xs text-white/60 flex-1">{s.source}</span>
                      <span className="text-xs text-white/40 tabular-nums font-mono">{s.count} leads</span>
                      <span className="text-xs tabular-nums font-mono" style={{ color: s.conversion_rate > 0 ? '#2BC48A' : 'rgba(255,255,255,0.25)' }}>{s.conversion_rate}%</span>
                      <Badge variant="outline" className="text-[9px] border-white/8 text-white/25 tabular-nums">Avg {s.avg_score}</Badge>
                    </div>
                  ))}
                </div>
              ) : <div className="h-[180px] flex items-center justify-center text-white/20 text-xs">No data</div>}
            </div>
          </div>

          {/* Velocity */}
          {velocityData.length > 0 && (
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Pipeline Velocity (Avg Days per Stage)</h3>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={velocityData} layout="vertical">
                  <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 9 }} axisLine={false} />
                  <YAxis type="category" dataKey="stage" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} axisLine={false} width={100} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="avg_days" name="Avg Days" fill="#FF0080" radius={[0, 6, 6, 0]} fillOpacity={0.6} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </TabsContent>

        {/* FUNNEL TAB */}
        <TabsContent value="funnel" className="space-y-6">
          {funnel && (
            <>
              <div className="grid grid-cols-3 gap-4">
                <div className="glass rounded-xl p-4">
                  <p className="text-[10px] text-white/30 uppercase tracking-wider">Win Rate</p>
                  <p className="text-3xl font-bold text-emerald-400" style={{ fontFamily: 'Space Grotesk' }}>{funnel.win_rate}%</p>
                  <p className="text-[10px] text-white/25 mt-1">{funnel.closed_won} won / {funnel.closed_won + funnel.closed_lost} closed</p>
                </div>
                <div className="glass rounded-xl p-4">
                  <p className="text-[10px] text-white/30 uppercase tracking-wider">Overall Conversion</p>
                  <p className="text-3xl font-bold text-cyan-400" style={{ fontFamily: 'Space Grotesk' }}>{funnel.overall_conversion}%</p>
                  <p className="text-[10px] text-white/25 mt-1">{funnel.closed_won} won / {funnel.total_leads} total</p>
                </div>
                <div className="glass rounded-xl p-4">
                  <p className="text-[10px] text-white/30 uppercase tracking-wider">Avg Response Time</p>
                  <p className="text-3xl font-bold text-pink-400" style={{ fontFamily: 'Space Grotesk' }}>{responseTime?.avg_hours || 0}h</p>
                  <p className="text-[10px] text-white/25 mt-1">{responseTime?.under_1h || 0} under 1hr / {responseTime?.total_measured || 0} measured</p>
                </div>
              </div>

              {/* Visual Funnel */}
              <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Conversion Funnel</h3>
                <div className="space-y-2">
                  {funnel.funnel?.map((stage, i) => {
                    const maxCount = Math.max(...funnel.funnel.map(s => s.count), 1);
                    const width = Math.max((stage.count / maxCount) * 100, 5);
                    return (
                      <div key={stage.stage} className="flex items-center gap-3">
                        <span className="text-xs text-white/50 w-28 text-right truncate">{stage.stage.replace(/_/g, ' ')}</span>
                        <div className="flex-1 h-7 rounded-lg bg-white/3 overflow-hidden relative">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${width}%` }}
                            transition={{ delay: i * 0.1, duration: 0.5, ease: 'easeOut' }}
                            className="h-full rounded-lg"
                            style={{ background: `linear-gradient(90deg, ${COLORS[i % COLORS.length]}40, ${COLORS[i % COLORS.length]}80)` }}
                          />
                          <span className="absolute inset-0 flex items-center px-3 text-[11px] text-white/70 font-mono tabular-nums">
                            {stage.count} ({stage.percentage}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* TEAM TAB */}
        <TabsContent value="team" className="space-y-6">
          <div className="glass rounded-xl overflow-hidden">
            <div className="p-4 border-b border-white/6">
              <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Team Performance (Last 30 Days)</h3>
            </div>
            {teamPerf && teamPerf.length > 0 ? (
              <div className="divide-y divide-white/4">
                {teamPerf.map((member, i) => (
                  <div key={member.user_id} className="flex items-center gap-4 p-4 hover:bg-white/2 transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400/20 to-pink-500/10 flex items-center justify-center text-xs font-bold text-white/60">
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-white/80 font-medium">{member.name || member.email}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className={`text-[9px] ${
                          member.role === 'admin' ? 'border-pink-500/20 text-pink-400' :
                          member.role === 'manager' ? 'border-cyan-400/20 text-cyan-400' :
                          'border-white/10 text-white/30'
                        }`}>{member.role}</Badge>
                      </div>
                    </div>
                    <div className="text-center px-3">
                      <p className="text-lg font-bold text-cyan-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{member.total_assigned}</p>
                      <p className="text-[9px] text-white/25">Assigned</p>
                    </div>
                    <div className="text-center px-3">
                      <p className="text-lg font-bold text-emerald-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{member.won}</p>
                      <p className="text-[9px] text-white/25">Won</p>
                    </div>
                    <div className="text-center px-3">
                      <p className="text-lg font-bold tabular-nums" style={{ fontFamily: 'Space Grotesk', color: member.conversion_rate > 20 ? '#2BC48A' : member.conversion_rate > 0 ? '#FFB347' : 'rgba(255,255,255,0.2)' }}>{member.conversion_rate}%</p>
                      <p className="text-[9px] text-white/25">Conversion</p>
                    </div>
                    <div className="text-center px-3">
                      <p className="text-lg font-bold text-white/40 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{member.avg_score}</p>
                      <p className="text-[9px] text-white/25">Avg Score</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-white/25 text-sm">No team data yet</div>
            )}
          </div>
        </TabsContent>

        {/* ACTIVITY TAB */}
        <TabsContent value="activity" className="space-y-6">
          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Activity Trends (Last 14 Days)</h3>
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="gradCyan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00F0FF" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#00F0FF" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradPink" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF0080" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#FF0080" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="date" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 9 }} axisLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 9 }} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="new_leads" name="New Leads" stroke="#00F0FF" strokeWidth={2} fill="url(#gradCyan)" />
                  <Area type="monotone" dataKey="touchpoints" name="Touchpoints" stroke="#FF0080" strokeWidth={2} fill="url(#gradPink)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="h-[280px] flex items-center justify-center text-white/20 text-xs">No activity data yet</div>}
          </div>

          {/* Response Time Breakdown */}
          {responseTime && responseTime.total_measured > 0 && (
            <div className="glass rounded-xl p-5">
              <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4">Response Time Breakdown</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="text-center p-3 rounded-lg bg-white/3">
                  <p className="text-2xl font-bold text-cyan-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{responseTime.under_1h}</p>
                  <p className="text-[10px] text-white/30">Under 1 Hour</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-white/3">
                  <p className="text-2xl font-bold text-emerald-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{responseTime.under_24h}</p>
                  <p className="text-[10px] text-white/30">Under 24 Hours</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-white/3">
                  <p className="text-2xl font-bold text-amber-400 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{responseTime.over_48h}</p>
                  <p className="text-[10px] text-white/30">Over 48 Hours</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-white/3">
                  <p className="text-2xl font-bold text-white/50 tabular-nums" style={{ fontFamily: 'Space Grotesk' }}>{responseTime.median_hours}h</p>
                  <p className="text-[10px] text-white/30">Median</p>
                </div>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
