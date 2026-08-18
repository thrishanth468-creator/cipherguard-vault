import React from 'react';
import {
  LayoutDashboard,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Settings,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { ViewTab } from '../types';

export const MobileBottomNav: React.FC = () => {
  const { activeTab, setActiveTab, items, summary } = useVault();

  const tabs: Array<{ id: ViewTab; label: string; icon: any; badge?: number | string; badgeColor?: string }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'vault',
      label: 'Vault',
      icon: KeyRound,
      badge: items.length,
      badgeColor: 'bg-slate-800 text-slate-300',
    },
    {
      id: 'audit',
      label: 'Audit',
      icon: ShieldCheck,
      badge: summary && summary.overallScore < 75 ? `${summary.overallScore}%` : undefined,
      badgeColor: summary && summary.overallScore < 70 ? 'bg-rose-500 text-white' : 'bg-emerald-500/20 text-emerald-300',
    },
    {
      id: 'generator',
      label: 'Generator',
      icon: Sparkles,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
    },
  ];

  return (
    <nav
      id="mobile-bottom-nav"
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-slate-900/95 border-t border-slate-800/90 backdrop-blur-lg px-2 py-1.5 flex justify-around items-center safe-area-bottom shadow-2xl"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            id={`mobile-nav-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all relative cursor-pointer min-w-[56px] ${
              isActive
                ? 'text-cyan-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon className={`w-5 h-5 ${isActive ? 'scale-110' : ''} transition-transform`} />
              {tab.badge !== undefined && (
                <span
                  className={`absolute -top-1.5 -right-2 text-[9px] px-1 py-0.2 rounded-full font-bold leading-tight ${tab.badgeColor}`}
                >
                  {tab.badge}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-1 tracking-tight">{tab.label}</span>
            {isActive && (
              <span className="w-1 h-1 bg-cyan-400 rounded-full mt-0.5" />
            )}
          </button>
        );
      })}
    </nav>
  );
};
