import { 
  Users, 
  TrendingUp, 
  Clock, 
  Flame,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Target,
  Zap
} from 'lucide-react';
import { PIPELINE_STAGES, SCORE_LEVELS } from '../data/mockData';

function StatCard({ icon: Icon, label, value, change, changeType, color = 'cyan' }) {
  const colorClasses = {
    cyan: 'text-neon-cyan bg-neon-cyan/10',
    magenta: 'text-neon-magenta bg-neon-magenta/10',
    blue: 'text-neon-blue bg-neon-blue/10',
    green: 'text-green-400 bg-green-400/10',
  };

  return (
    <div className="glass-card rounded-2xl p-6 hover:border-white/10 transition-all group">
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        {change && (
          <div className={`flex items-center gap-1 text-sm ${changeType === 'up' ? 'text-green-400' : 'text-red-400'}`}>
            {changeType === 'up' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
            {change}%
          </div>
        )}
      </div>
      <div>
        <p className="text-3xl font-bold text-white group-hover:text-glow-cyan transition-all">
          {value}
        </p>
        <p className="text-sm text-gray-400 mt-1">{label}</p>
      </div>
    </div>
  );
}

function UpcomingAction({ lead, action }) {
  const isOverdue = new Date(action.dueDate) < new Date();
  const dueDate = new Date(action.dueDate);
  const timeStr = dueDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const dateStr = dueDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div className={`
      glass-card rounded-xl p-4 border-l-4 
      ${isOverdue ? 'border-red-500' : 'border-neon-cyan'}
      hover:bg-white/5 transition-all cursor-pointer
    `}>
      <div className="flex items-start justify-between">
        <div>
          <h4 className="font-medium text-white">{lead.name}</h4>
          <p className="text-sm text-gray-400 mt-1">{action.description}</p>
        </div>
        <div className="text-right">
          <p className={`text-sm font-medium ${isOverdue ? 'text-red-400' : 'text-neon-cyan'}`}>
            {isOverdue ? 'Overdue' : timeStr}
          </p>
          <p className="text-xs text-gray-500">{dateStr}</p>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ leads }) {
  const hotLeads = leads.filter(l => l.score === 'hot').length;
  const warmLeads = leads.filter(l => l.score === 'warm').length;
  const coldLeads = leads.filter(l => l.score === 'cold').length;

  const upcomingActions = leads
    .filter(l => l.nextAction)
    .sort((a, b) => new Date(a.nextAction.dueDate) - new Date(b.nextAction.dueDate))
    .slice(0, 5);

  const pipelineValue = leads.reduce((acc, lead) => {
    const capitalMatch = lead.capitalStatus.match(/\$?([\d,]+)K?/);
    if (capitalMatch) {
      let value = parseInt(capitalMatch[1].replace(',', ''));
      if (lead.capitalStatus.includes('K')) value *= 1000;
      return acc + value;
    }
    return acc;
  }, 0);

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 mt-1">Welcome back. Here's your pipeline overview.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-sm text-green-400">AI Active</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={Users}
          label="Total Leads"
          value={leads.length}
          change={12}
          changeType="up"
          color="cyan"
        />
        <StatCard
          icon={Flame}
          label="Hot Leads"
          value={hotLeads}
          change={8}
          changeType="up"
          color="magenta"
        />
        <StatCard
          icon={Target}
          label="Pipeline Value"
          value={`$${(pipelineValue / 1000).toFixed(0)}K`}
          change={15}
          changeType="up"
          color="green"
        />
        <StatCard
          icon={TrendingUp}
          label="Conversion Rate"
          value="24%"
          change={3}
          changeType="up"
          color="blue"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline Overview */}
        <div className="lg:col-span-2 glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-6">Pipeline Overview</h3>
          <div className="grid grid-cols-5 gap-4">
            {PIPELINE_STAGES.map((stage) => {
              const count = leads.filter(l => l.stage === stage.id).length;
              const percentage = leads.length > 0 ? (count / leads.length) * 100 : 0;
              
              return (
                <div key={stage.id} className="text-center">
                  <div className="relative h-32 mb-3">
                    <div className="absolute inset-x-0 bottom-0 bg-onyx-600 rounded-lg overflow-hidden">
                      <div 
                        className="bg-gradient-to-t from-neon-cyan/50 to-neon-cyan/20 transition-all duration-500"
                        style={{ height: `${Math.max(percentage * 1.5, 10)}%` }}
                      />
                    </div>
                    <div className="absolute inset-0 flex items-end justify-center pb-2">
                      <span className="text-2xl font-bold text-white">{count}</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 truncate">{stage.name}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Score Distribution */}
        <div className="glass-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-white mb-6">Lead Scores</h3>
          <div className="space-y-4">
            {[
              { label: 'Hot', count: hotLeads, color: 'bg-pink-500', percent: (hotLeads / leads.length) * 100 },
              { label: 'Warm', count: warmLeads, color: 'bg-orange-500', percent: (warmLeads / leads.length) * 100 },
              { label: 'Cold', count: coldLeads, color: 'bg-slate-500', percent: (coldLeads / leads.length) * 100 },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-300">{item.label}</span>
                  <span className="text-sm font-medium text-white">{item.count}</span>
                </div>
                <div className="h-2 bg-onyx-600 rounded-full overflow-hidden">
                  <div 
                    className={`h-full ${item.color} transition-all duration-500`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Upcoming Actions */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-white">Upcoming Actions</h3>
          <button className="text-sm text-neon-cyan hover:underline">View All</button>
        </div>
        <div className="space-y-4">
          {upcomingActions.map((lead) => (
            <UpcomingAction key={lead.id} lead={lead} action={lead.nextAction} />
          ))}
          {upcomingActions.length === 0 && (
            <p className="text-center text-gray-500 py-8">No upcoming actions scheduled.</p>
          )}
        </div>
      </div>

      {/* AI Insights */}
      <div className="glass-card rounded-2xl p-6 gradient-border">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-neon-magenta/20">
            <Zap className="w-5 h-5 text-neon-magenta" />
          </div>
          <h3 className="text-lg font-semibold text-white">AI Insights</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-onyx-700/50 rounded-xl p-4">
            <p className="text-sm text-gray-400 mb-2">Recommended Focus</p>
            <p className="text-white font-medium">David Park is ready to close — schedule FDD call ASAP</p>
          </div>
          <div className="bg-onyx-700/50 rounded-xl p-4">
            <p className="text-sm text-gray-400 mb-2">Risk Alert</p>
            <p className="text-white font-medium">2 leads haven't been contacted in 48+ hours</p>
          </div>
          <div className="bg-onyx-700/50 rounded-xl p-4">
            <p className="text-sm text-gray-400 mb-2">Opportunity</p>
            <p className="text-white font-medium">Austin market showing 40% higher conversion</p>
          </div>
        </div>
      </div>
    </div>
  );
}
