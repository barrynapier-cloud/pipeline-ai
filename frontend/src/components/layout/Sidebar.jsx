import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../App';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { Separator } from '../ui/separator';
import {
  LayoutDashboard, Building2, Users, FileText, GitBranch,
  BarChart3, Shield, Settings, ChevronLeft, ChevronRight, Zap
} from 'lucide-react';

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Pipeline', section: 'main' },
  { path: '/brands', icon: Building2, label: 'Brands', section: 'main' },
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
        className={`fixed left-0 top-0 bottom-0 z-50 glass flex flex-col transition-[width] duration-300 ${collapsed ? 'w-[72px]' : 'w-[260px]'}`}
        style={{ borderRight: '1px solid rgba(255,255,255,0.08)' }}
      >
        {/* Logo */}
        <div className={`flex items-center h-16 px-4 ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <Zap className="w-7 h-7 text-cyan-400 flex-shrink-0" />
          {!collapsed && (
            <span className="text-lg font-bold text-cyan-400 glow-text-cyan whitespace-nowrap" style={{ fontFamily: 'Space Grotesk' }}>
              Franchise Flow
            </span>
          )}
        </div>

        <Separator className="bg-white/8" />

        {/* Nav Items */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {sections.map((section, si) => {
            const items = navItems.filter(i => i.section === section.id);
            return (
              <div key={section.id}>
                {si > 0 && <Separator className="bg-white/6 my-3" />}
                {!collapsed && (
                  <p className="text-[10px] uppercase tracking-widest text-white/30 px-3 mb-2 font-medium">{section.label}</p>
                )}
                {items.map((item) => {
                  const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
                  const btn = (
                    <button
                      key={item.path}
                      data-testid={`primary-nav-item-${item.label.toLowerCase()}`}
                      onClick={() => navigate(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-200 relative ${
                        isActive
                          ? 'bg-cyan-400/10 text-cyan-400'
                          : 'text-white/60 hover:text-white hover:bg-white/5'
                      } ${collapsed ? 'justify-center' : ''}`}
                    >
                      {isActive && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-cyan-400 rounded-r-full shadow-[0_0_10px_rgba(0,240,255,0.5)]" />
                      )}
                      <item.icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-cyan-400' : ''}`} />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.path}>
                        <TooltipTrigger asChild>{btn}</TooltipTrigger>
                        <TooltipContent side="right" className="bg-[#0E1630] border-white/10 text-white">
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
        <div className="p-3 border-t border-white/8">
          <button
            data-testid="sidebar-toggle"
            onClick={onToggle}
            className="w-full flex items-center justify-center p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/5 transition-colors duration-200"
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </TooltipProvider>
  );
}
