import { Search, Bell, Plus, Filter, RefreshCw } from 'lucide-react';
import { useState } from 'react';

export default function Header({ searchQuery, setSearchQuery, onAddLead, onRefresh }) {
  const [notifications] = useState([
    { id: 1, message: '3 leads need follow-up today', time: '2m ago' },
    { id: 2, message: 'Robert Martinez ready to close!', time: '1h ago' },
  ]);
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <header className="h-20 glass border-b border-white/5 flex items-center justify-between px-8">
      {/* Search */}
      <div className="relative flex-1 max-w-xl">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search leads by name, email, market..."
          className="w-full pl-12 pr-4 py-3 rounded-xl
            bg-onyx-700/50 border border-white/5
            text-white placeholder-gray-500
            focus:outline-none focus:border-neon-cyan/30 focus:ring-1 focus:ring-neon-cyan/20
            transition-all duration-200"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4 ml-8">
        {/* Refresh */}
        <button
          onClick={onRefresh}
          className="p-3 rounded-xl bg-onyx-700/50 border border-white/5
            text-gray-400 hover:text-white hover:border-neon-cyan/30
            transition-all duration-200 group"
        >
          <RefreshCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
        </button>

        {/* Filter */}
        <button className="p-3 rounded-xl bg-onyx-700/50 border border-white/5
          text-gray-400 hover:text-white hover:border-neon-cyan/30
          transition-all duration-200">
          <Filter className="w-5 h-5" />
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-3 rounded-xl bg-onyx-700/50 border border-white/5
              text-gray-400 hover:text-white hover:border-neon-cyan/30
              transition-all duration-200"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-neon-magenta rounded-full animate-pulse" />
          </button>

          {/* Notification Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 top-14 w-80 glass rounded-xl border border-white/10 
              overflow-hidden animate-slide-up z-50">
              <div className="p-4 border-b border-white/5">
                <h3 className="text-sm font-semibold text-white">Notifications</h3>
              </div>
              <div className="max-h-64 overflow-y-auto">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="p-4 border-b border-white/5 hover:bg-white/5 
                      transition-colors cursor-pointer"
                  >
                    <p className="text-sm text-gray-300">{notif.message}</p>
                    <span className="text-xs text-gray-500 mt-1">{notif.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Add Lead */}
        <button
          onClick={onAddLead}
          className="flex items-center gap-2 px-5 py-3 rounded-xl
            bg-gradient-to-r from-neon-cyan to-neon-blue
            text-black font-semibold
            hover:shadow-neon-cyan hover:scale-105
            transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          <span>Add Lead</span>
        </button>
      </div>
    </header>
  );
}
