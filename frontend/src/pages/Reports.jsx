import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../App';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { BarChart3, TrendingUp, Users, Target, Activity } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend } from 'recharts';

const COLORS = ['#00F0FF', '#2E84FF', '#AA78FF', '#2BC48A', '#FFB347', '#FF6B6B'];

export default function Reports() {
  const { API, activeBrand, brands } = useApp();
  const [pipelineReport, setPipelineReport] = useState(null);
  const [activityReport, setActivityReport] = useState(null);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const brandParam = selectedBrand !== 'all' ? `?brand_id=${selectedBrand}` : '';
      const [pRes, aRes] = await Promise.all([
        fetch(`${API}/api/reports/pipeline${brandParam}`),
        fetch(`${API}/api/reports/activity`)
      ]);
      const pData = await pRes.json();
      const aData = await aRes.json();
      setPipelineReport(pData.report);
      setActivityReport(aData.report);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [API, selectedBrand]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const stageChartData = pipelineReport?.stage_distribution
    ? Object.entries(pipelineReport.stage_distribution).map(([name, count]) => ({ name: name.replace(/_/g, ' '), count }))
    : [];

  const sourceChartData = pipelineReport?.source_distribution
    ? Object.entries(pipelineReport.source_distribution).map(([name, count]) => ({ name, count }))
    : [];

  const activityChartData = activityReport?.daily_activity
    ? Object.entries(activityReport.daily_activity).map(([date, count]) => ({ date: date.slice(5), count })).slice(-14)
    : [];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload?.length) {
      return (
        <div className="glass rounded-lg p-2 px-3 text-xs">
          <p className="text-white/60">{label}</p>
          <p className="text-cyan-400 font-semibold">{payload[0].value}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div data-testid="reports-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk' }}>Reports</h1>
          <p className="text-sm text-white/50 mt-1">Pipeline analytics and performance metrics</p>
        </div>
        <Select value={selectedBrand} onValueChange={setSelectedBrand}>
          <SelectTrigger className="w-48 bg-black/20 border-white/10 text-white">
            <SelectValue placeholder="All Brands" />
          </SelectTrigger>
          <SelectContent className="bg-[#0A1020] border-white/10">
            <SelectItem value="all" className="text-white/80">All Brands</SelectItem>
            {brands.map(b => (
              <SelectItem key={b.id} value={b.id} className="text-white/80">{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Leads', value: pipelineReport?.total_leads || 0, icon: Users, color: '#00F0FF' },
          { label: 'New This Month', value: pipelineReport?.new_this_month || 0, icon: TrendingUp, color: '#2E84FF' },
          { label: 'Avg Score', value: pipelineReport?.avg_score || 0, icon: Target, color: '#AA78FF' },
          { label: 'Conversion', value: `${pipelineReport?.conversion_rate || 0}%`, icon: Activity, color: '#2BC48A' },
        ].map(kpi => (
          <div key={kpi.label} data-testid={`reports-kpi-${kpi.label.toLowerCase().replace(/\s/g, '-')}`} className="glass rounded-xl p-4 glass-hover transition-all duration-200">
            <div className="flex items-center justify-between mb-2">
              <kpi.icon className="w-5 h-5" style={{ color: kpi.color }} />
              <p className="text-xs text-white/40 uppercase tracking-wider">{kpi.label}</p>
            </div>
            <p className="text-2xl font-bold tabular-nums" style={{ fontFamily: 'Space Grotesk', color: kpi.color }}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline Distribution */}
        <div data-testid="reports-chart-pipeline" className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Pipeline Distribution</h3>
          {stageChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stageChartData}>
                <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" fill="#00F0FF" radius={[6, 6, 0, 0]} fillOpacity={0.7} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-white/30 text-sm">No data yet</div>
          )}
        </div>

        {/* Source Distribution */}
        <div data-testid="reports-chart-sources" className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Lead Sources</h3>
          {sourceChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={sourceChartData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} dataKey="count" nameKey="name" paddingAngle={4}>
                  {sourceChartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-white/30 text-sm">No data yet</div>
          )}
        </div>

        {/* Activity Over Time */}
        <div data-testid="reports-chart-activity" className="glass rounded-xl p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Activity (Last 14 Days)</h3>
          {activityChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={activityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }} axisLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="count" stroke="#00F0FF" strokeWidth={2} dot={{ fill: '#00F0FF', r: 3 }} activeDot={{ r: 5, fill: '#00F0FF' }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-white/30 text-sm">No activity data yet</div>
          )}
        </div>
      </div>
    </div>
  );
}
