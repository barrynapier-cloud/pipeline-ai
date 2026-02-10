import React, { useState } from 'react';
import { useApp } from '../../App';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { ScrollArea } from '../ui/scroll-area';
import { Bell, Search, ChevronDown, User, LogOut, Building2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Topbar() {
  const { user, brands, activeBrand, setActiveBrand, notifications, unreadCount, fetchNotifications, logout, API } = useApp();
  const [searchOpen, setSearchOpen] = useState(false);

  const markAllRead = async () => {
    try {
      await fetch(`${API}/api/notifications/mark-read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      fetchNotifications();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="sticky top-0 z-40 h-16 glass-strong flex items-center justify-between px-6" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
      {/* Left: Brand Switcher */}
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              data-testid="brand-switcher"
              variant="ghost"
              className="flex items-center gap-2 text-white/80 hover:text-white hover:bg-white/5 h-9 px-3"
            >
              <Building2 className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium">
                {activeBrand?.name || 'Select Brand'}
              </span>
              <ChevronDown className="w-4 h-4 text-white/40" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="bg-[#0A1020] border-white/10 min-w-[200px]">
            {brands.map(brand => (
              <DropdownMenuItem
                key={brand.id}
                data-testid={`brand-option-${brand.id}`}
                onClick={() => setActiveBrand(brand)}
                className={`text-white/80 hover:text-white cursor-pointer ${
                  activeBrand?.id === brand.id ? 'bg-cyan-400/10 text-cyan-400' : ''
                }`}
              >
                <Building2 className="w-4 h-4 mr-2" />
                {brand.name}
              </DropdownMenuItem>
            ))}
            {brands.length === 0 && (
              <DropdownMenuItem disabled className="text-white/40">
                No brands yet
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Right: Search, Notifications, User */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              data-testid="notifications-bell-button"
              variant="ghost"
              size="icon"
              className="relative text-white/60 hover:text-white hover:bg-white/5 h-9 w-9"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-cyan-400 text-[10px] text-slate-900 font-bold rounded-full flex items-center justify-center pulse-notification">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            data-testid="notifications-feed"
            className="w-[380px] p-0 bg-[#0A1020] border-white/10"
            align="end"
          >
            <div className="p-4 border-b border-white/8 flex items-center justify-between">
              <h3 className="font-semibold text-white text-sm" style={{ fontFamily: 'Space Grotesk' }}>Notifications</h3>
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="text-xs text-cyan-400 hover:text-cyan-300">
                  Mark all read
                </button>
              )}
            </div>
            <ScrollArea className="max-h-[400px]">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-white/40 text-sm">No notifications yet</div>
              ) : (
                <div className="divide-y divide-white/5">
                  {notifications.map(n => (
                    <div key={n.id} className={`p-3 px-4 ${!n.read ? 'bg-cyan-400/5' : ''}`}>
                      <div className="flex items-start gap-3">
                        <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                          n.type === 'new_lead' ? 'bg-cyan-400' :
                          n.type === 'stage_change' ? 'bg-blue-400' : 'bg-white/30'
                        }`} />
                        <div>
                          <p className="text-sm text-white/80">{n.message}</p>
                          <p className="text-xs text-white/30 mt-0.5">
                            {new Date(n.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </PopoverContent>
        </Popover>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              data-testid="user-menu-trigger"
              variant="ghost"
              className="flex items-center gap-2 text-white/60 hover:text-white hover:bg-white/5 h-9 px-3"
            >
              <div className="w-7 h-7 rounded-lg bg-cyan-400/20 flex items-center justify-center">
                <User className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="text-sm hidden md:inline">{user?.name || user?.email}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="bg-[#0A1020] border-white/10" align="end">
            <div className="px-3 py-2">
              <p className="text-sm text-white font-medium">{user?.name}</p>
              <p className="text-xs text-white/40">{user?.email}</p>
              <Badge variant="outline" className="mt-1 text-[10px] border-cyan-400/30 text-cyan-400">
                {user?.role}
              </Badge>
            </div>
            <DropdownMenuSeparator className="bg-white/8" />
            <DropdownMenuItem
              data-testid="logout-button"
              onClick={logout}
              className="text-red-400 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4 mr-2" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
