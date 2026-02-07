import { 
  LayoutDashboard, 
  Users, 
  Kanban, 
  BarChart3, 
  Settings, 
  Zap,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', id: 'dashboard' },
  { icon: Kanban, label: 'Pipeline', id: 'pipeline' },
  { icon: Users, label: 'All Leads', id: 'leads' },
  { icon: BarChart3, label: 'Analytics', id: 'analytics' },
  { icon: Settings, label: 'Settings', id: 'settings' },
];

export default function Sidebar({ activeView, setActiveView, collapsed, setCollapsed }) {
  return (
    <aside 
      className={`
        fixed left-0 top-0 h-screen z-40
        glass border-r border-white/5
        transition-all duration-300 ease-out
        ${collapsed ? 'w-20' : 'w-64'}
      `}
    >
      {/* Logo */}
      <div className="h-20 flex items-center justify-center border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Zap className="w-8 h-8 text-neon-cyan" />
            <div className="absolute inset-0 blur-lg bg-neon-cyan/30 animate-pulse-slow" />
          </div>
          {!collapsed && (
            <span className="text-xl font-bold bg-gradient-to-r from-neon-cyan via-neon-blue to-neon-magenta bg-clip-text text-transparent">
              Pipeline AI
            </span>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="p-4 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-xl
                transition-all duration-200
                ${isActive 
                  ? 'bg-neon-cyan/10 text-neon-cyan neon-glow-cyan' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                }
                ${collapsed ? 'justify-center' : ''}
              `}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && (
                <span className="font-medium">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute bottom-6 right-0 translate-x-1/2 w-6 h-6 
          rounded-full bg-onyx-600 border border-white/10
          flex items-center justify-center
          hover:bg-onyx-500 hover:border-neon-cyan/30
          transition-all duration-200"
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3 text-gray-400" />
        ) : (
          <ChevronLeft className="w-3 h-3 text-gray-400" />
        )}
      </button>

      {/* AI Status */}
      <div className={`absolute bottom-6 left-4 right-4 ${collapsed ? 'hidden' : ''}`}>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-gray-400">AI Assistant Active</span>
          </div>
          <p className="text-xs text-gray-500">
            Ready to automate follow-ups
          </p>
        </div>
      </div>
    </aside>
  );
}
