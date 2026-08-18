import React from 'react';
import {
  LayoutDashboard,
  KeyRound,
  ShieldCheck,
  Sparkles,
  History,
  Settings,
  AlertTriangle,
  Copy,
  AlertOctagon,
  Clock,
  Star,
  Layers,
  Globe,
  Building,
  GraduationCap,
  Briefcase,
  ShoppingCart,
  Film,
  Folder,
  X,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { CategoryType, HygieneFilter, ViewTab } from '../types';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    selectedCategory,
    setSelectedCategory,
    selectedHygieneFilter,
    setSelectedHygieneFilter,
    items,
    summary,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
  } = useVault();

  const categories: Array<{ label: CategoryType; icon: any }> = [
    { label: 'Banking', icon: Building },
    { label: 'Work', icon: Briefcase },
    { label: 'Social', icon: Globe },
    { label: 'Education', icon: GraduationCap },
    { label: 'Shopping', icon: ShoppingCart },
    { label: 'Entertainment', icon: Film },
    { label: 'Other', icon: Folder },
  ];

  const getCategoryCount = (cat: CategoryType) => items.filter(i => i.category === cat).length;
  const favoritesCount = items.filter(i => i.isFavorite).length;

  const handleNavClick = (tab: ViewTab) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  const handleVaultFilter = (category: CategoryType | 'All', hygiene: HygieneFilter) => {
    setActiveTab('vault');
    setSelectedCategory(category);
    setSelectedHygieneFilter(hygiene);
    setIsMobileMenuOpen(false);
  };

  const renderContent = () => (
    <>
      <div className="space-y-6">
        {/* Main Navigation */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Platform
            </p>
            {/* Mobile close button inside drawer */}
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="md:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              title="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            id="nav-tab-dashboard"
            onClick={() => handleNavClick('dashboard')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <LayoutDashboard className="w-4 h-4" />
              <span>Intelligence Dashboard</span>
            </div>
          </button>

          <button
            id="nav-tab-vault"
            onClick={() => handleVaultFilter('All', 'all')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              activeTab === 'vault' && selectedCategory === 'All' && selectedHygieneFilter === 'all'
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <KeyRound className="w-4 h-4" />
              <span>Encrypted Vault</span>
            </div>
            <span className="text-[11px] font-semibold bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
              {items.length}
            </span>
          </button>

          <button
            id="nav-tab-audit"
            onClick={() => handleNavClick('audit')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Hygiene & Breach Audit</span>
            </div>
            {summary && summary.overallScore < 75 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </button>

          <button
            id="nav-tab-generator"
            onClick={() => handleNavClick('generator')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              activeTab === 'generator'
                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Password Laboratory</span>
            </div>
          </button>
        </div>

        {/* Security Hygiene Alerts Filters */}
        <div className="space-y-1 pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Hygiene Alerts
            </p>
            {summary && summary.overallScore < 70 && (
              <span className="text-[10px] text-rose-400 font-semibold">Action Needed</span>
            )}
          </div>

          <button
            id="filter-hygiene-at-risk"
            onClick={() => handleVaultFilter('All', 'at-risk')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'at-risk'
                ? 'bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span>All At-Risk Items</span>
            </div>
            <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
              {(summary?.weakCount || 0) + (summary?.reusedCount || 0) + (summary?.breachedCount || 0)}
            </span>
          </button>

          <button
            id="filter-hygiene-breached"
            onClick={() => handleVaultFilter('All', 'breached')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'breached'
                ? 'bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <AlertOctagon className="w-3.5 h-3.5 text-rose-500" />
              <span>Breached (HIBP)</span>
            </div>
            <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
              {summary?.breachedCount || 0}
            </span>
          </button>

          <button
            id="filter-hygiene-reused"
            onClick={() => handleVaultFilter('All', 'reused')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'reused'
                ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              <span>Reused Passwords</span>
            </div>
            <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
              {summary?.reusedCount || 0}
            </span>
          </button>

          <button
            id="filter-hygiene-weak"
            onClick={() => handleVaultFilter('All', 'weak')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'weak'
                ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Weak & Short</span>
            </div>
            <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
              {summary?.weakCount || 0}
            </span>
          </button>

          <button
            id="filter-hygiene-old"
            onClick={() => handleVaultFilter('All', 'old')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'old'
                ? 'bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Clock className="w-3.5 h-3.5 text-blue-400" />
              <span>Old ({'>'} 90 days)</span>
            </div>
            <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
              {summary?.oldCount || 0}
            </span>
          </button>
        </div>

        {/* Categories */}
        <div className="space-y-1 pt-2 border-t border-slate-800/80">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Categories
          </p>

          <button
            id="filter-category-all"
            onClick={() => handleVaultFilter('All', 'all')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedCategory === 'All' && selectedHygieneFilter === 'all'
                ? 'bg-slate-800 text-white font-medium'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>All Categories</span>
            </div>
            <span className="text-[11px] text-slate-500">{items.length}</span>
          </button>

          <button
            id="filter-category-favorites"
            onClick={() => handleVaultFilter('All', 'favorites')}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
              activeTab === 'vault' && selectedHygieneFilter === 'favorites'
                ? 'bg-amber-500/15 text-amber-300 font-medium'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>Favorites</span>
            </div>
            <span className="text-[11px] text-slate-500">{favoritesCount}</span>
          </button>

          {categories.map((cat) => {
            const Icon = cat.icon;
            const count = getCategoryCount(cat.label);
            const isSelected = activeTab === 'vault' && selectedCategory === cat.label;
            return (
              <button
                key={cat.label}
                id={`filter-category-${cat.label.toLowerCase()}`}
                onClick={() => handleVaultFilter(cat.label, 'all')}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
                  isSelected
                    ? 'bg-slate-800 text-cyan-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                  <span>{cat.label}</span>
                </div>
                <span className="text-[11px] text-slate-500">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="pt-4 border-t border-slate-800/80 space-y-1">
        <button
          id="nav-tab-logs"
          onClick={() => handleNavClick('logs')}
          className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
            activeTab === 'logs'
              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
          }`}
        >
          <History className="w-4 h-4 text-slate-400" />
          <span>Security Audit Trail</span>
        </button>

        <button
          id="nav-tab-settings"
          onClick={() => handleNavClick('settings')}
          className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
          }`}
        >
          <Settings className="w-4 h-4 text-slate-400" />
          <span>Security Settings & Backup</span>
        </button>

        <div className="px-3 pt-2 text-[10px] text-slate-500 flex items-center justify-between">
          <span>Encrypted with AES-256-GCM</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-900/60 border-r border-slate-800/80 p-4 flex-col justify-between shrink-0 select-none overflow-y-auto">
        {renderContent()}
      </aside>

      {/* Mobile Slide-Over Drawer with Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-80 max-w-[85vw] bg-slate-900 border-r border-slate-800 shadow-2xl p-4 flex flex-col justify-between overflow-y-auto z-10 animate-in slide-in-from-left duration-200">
            {renderContent()}
          </div>
        </div>
      )}
    </>
  );
};

