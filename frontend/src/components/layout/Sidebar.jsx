import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../App';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { Separator } from '../ui/separator';
import {
  LayoutDashboard, Building2, Users, FileText, GitBranch,
  BarChart3, Shield, Settings, ChevronLeft, ChevronRight, Zap,
  Contact, Send
} from 'lucide-react';

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Pipeline', section: 'main' },
  { path: '/contacts', icon: Contact, label: 'Contacts', section: 'main' },
  { path: '/brands', icon: Building2, label: 'Brands', section: 'main' },
  { path: '/campaigns', icon: Send, label: 'Campaigns', section: 'content' },
  { path: '/templates', icon: FileText, label: 'Templates', section: 'content' },
  { path: '/sequences', icon: GitBranch, label: 'Sequences', section: 'content' },
  { path: '/reports', icon: BarChart3, label: 'Reports', section: 'analytics' },
  { path: '/admin', icon: Shield, label: 'Admin', section: 'system' },
  { path: '/settings', icon: Settings, label: 'Settings', section: 'system' },
];

export default function Sidebar({ collapsed, onToggle }) {
  const location = useLocation();
  const navigate = useNavigate();

  const sections = [
    { id: 'main', label: 'Main' },
    { id: 'content', label: 'Content' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'system', label: 'System' },
  ];

  return (
    <TooltipProvider delayDuration={0}>
      <div
        data-testid="primary-nav"
        className={`fixed left-0 top-0 bottom-0 z-50 glass-strong flex flex-col transition-[width] duration-300 ${collapsed ? 'w-[72px]' : 'w-[260px]'}`}
        style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}
      >
        {/* Logo */}
        <div className={`flex items-center h-16 px-4 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-pink-500 flex items-center justify-center flex-shrink-0 shadow-[0_0_15px_rgba(0,240,255,0.2)]">
            <Zap className="w-4.5 h-4.5 text-white" />
          </div>
          {!collapsed && (
            <span className="text-lg font-bold neon-text whitespace-nowrap" style={{ fontFamily: 'Space Grotesk' }}>
              HyperLead
            </span>
          )}
        </div>

        <Separator className="bg-white/5" />

        {/* Nav Items */}
        <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
          {sections.map((section, si) => {
            const items = navItems.filter(i => i.section === section.id);
            return (
              <div key={section.id}>
                {si > 0 && <Separator className="bg-white/5 my-3" />}
                {!collapsed && (
                  <p className="text-[10px] uppercase tracking-[0.15em] text-white/25 px-3 mb-2 font-medium">{section.label}</p>
                )}
                {items.map((item) => {
                  const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
                  const btn = (
                    <button
                      key={item.path}
                      data-testid={`primary-nav-item-${item.label.toLowerCase()}`}
                      onClick={() => navigate(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative group ${
                        isActive
                          ? 'text-white'
                          : 'text-white/45 hover:text-white/80 hover:bg-white/4'
                      } ${collapsed ? 'justify-center' : ''}`}
                    >
                      {isActive && (
                        <>
                          <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-400/10 to-pink-500/5" />
                          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-gradient-to-b from-cyan-400 to-pink-500 shadow-[0_0_12px_rgba(0,240,255,0.5)]" />
                        </>
                      )}
                      <item.icon className={`w-[18px] h-[18px] flex-shrink-0 relative z-10 ${isActive ? 'text-cyan-400' : 'group-hover:text-white/70'}`} />
                      {!collapsed && <span className="relative z-10">{item.label}</span>}
                    </button>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.path}>
                        <TooltipTrigger asChild>{btn}</TooltipTrigger>
                        <TooltipContent side="right" className="bg-[#0A0E18] border-white/10 text-white text-xs">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }
                  return btn;
                })}
              </div>
            );
          })}
        </nav>

        {/* Collapse Toggle */}
        <div className="p-3 border-t border-white/5">
          <button
            data-testid="sidebar-toggle"
            onClick={onToggle}
            className="w-full flex items-center justify-center p-2 rounded-xl text-white/30 hover:text-white/60 hover:bg-white/4 transition-all duration-200"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </TooltipProvider>
  );
}
