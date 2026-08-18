import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Plus,
  Lock,
  LogOut,
  RefreshCw,
  Clock,
  Key,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useVault } from '../context/VaultContext';

export const Navbar: React.FC = () => {
  const { user, logout, lockVault, emergencyKey, clearEmergencyKey } = useAuth();
  const {
    summary,
    searchQuery,
    setSearchQuery,
    setIsAddModalOpen,
    runBreachScan,
    isScanningBreaches,
    setActiveTab,
    clipboardStatus,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
  } = useVault();

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    if (score >= 70) return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
    if (score >= 50) return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
    return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-900 border-b border-slate-800 text-slate-100 backdrop-blur-md bg-opacity-95">
      {/* Emergency Key Banner if newly generated */}
      {emergencyKey && (
        <div id="emergency-key-banner" className="bg-amber-500/15 border-b border-amber-500/30 px-3 sm:px-4 py-2 text-xs text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <Key className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              <strong>Emergency Key:</strong> <code className="bg-slate-950 px-1.5 py-0.5 rounded font-mono text-amber-300 select-all text-[11px]">{emergencyKey}</code>
            </span>
          </div>
          <button
            id="dismiss-emergency-key-btn"
            onClick={clearEmergencyKey}
            className="text-slate-400 hover:text-white underline text-xs cursor-pointer shrink-0"
          >
            I saved it
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left side: Mobile Menu Drawer Toggle + Brand */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          {/* Mobile hamburger menu toggle */}
          <button
            id="mobile-menu-toggle-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer transition min-w-[40px] min-h-[40px] flex items-center justify-center"
            title="Open category & filter menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Brand */}
          <div
            className="flex items-center space-x-2 sm:space-x-3 cursor-pointer select-none"
            onClick={() => setActiveTab('dashboard')}
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/30">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                  CipherGuard
                </span>
                <span className="hidden xs:inline text-[9px] uppercase tracking-wider font-semibold px-1 py-0.5 bg-cyan-500/20 text-cyan-300 rounded border border-cyan-500/30">
                  AES-256
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400">Password Hygiene & Vault</p>
            </div>
          </div>
        </div>

        {/* Global Search Bar (Desktop) */}
        <div className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="global-search-input"
              type="text"
              placeholder="Search vault (e.g. GitHub, bank, email)..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && window.location.hash !== '#vault') {
                  setActiveTab('vault');
                }
              }}
              className="w-full bg-slate-950/80 border border-slate-700/70 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-1.5 sm:space-x-3">
          {/* Mobile Search Toggle Button */}
          <button
            id="mobile-search-toggle-btn"
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            className="md:hidden p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
            title="Toggle search bar"
          >
            {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          {/* Clipboard countdown indicator */}
          {clipboardStatus.secondsRemaining > 0 && (
            <div id="clipboard-countdown-pill" className="flex items-center space-x-1 px-2 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
              <Clock className="w-3 h-3 text-cyan-400 animate-spin" />
              <span className="hidden xs:inline">Wiping in</span>
              <strong className="text-cyan-300">{clipboardStatus.secondsRemaining}s</strong>
            </div>
          )}

          {/* Security Score Badge */}
          {summary && (
            <button
              id="header-health-score-btn"
              onClick={() => setActiveTab('audit')}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition hover:opacity-90 ${getScoreColor(
                summary.overallScore
              )}`}
              title="Vault Security Health Score"
            >
              {summary.overallScore >= 70 ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
              )}
              <span className="font-bold text-slate-100 text-xs">{summary.overallScore}%</span>
            </button>
          )}

          {/* Breach scan button (Desktop) */}
          <button
            id="run-breach-scan-header-btn"
            onClick={runBreachScan}
            disabled={isScanningBreaches}
            className="hidden lg:flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer disabled:opacity-50"
            title="Scan all credentials against Have I Been Pwned breach database"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isScanningBreaches ? 'animate-spin' : ''}`} />
            <span>{isScanningBreaches ? 'Scanning...' : 'Audit Breaches'}</span>
          </button>

          {/* Add item button */}
          <button
            id="quick-add-credential-btn"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center space-x-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-md shadow-cyan-500/20 cursor-pointer transition transform active:scale-95 min-h-[36px]"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Credential</span>
          </button>

          {/* Lock Vault */}
          <button
            id="lock-vault-btn"
            onClick={lockVault}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            title="Lock Vault Immediately"
          >
            <Lock className="w-4 h-4" />
          </button>

          {/* User Profile / Logout */}
          <div className="relative group">
            <button
              id="user-profile-menu-btn"
              className="flex items-center space-x-1.5 pl-1.5 border-l border-slate-800 text-xs text-slate-300 hover:text-white cursor-pointer min-h-[36px]"
            >
              <div className="w-7 h-7 rounded-full bg-cyan-900/60 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300 text-xs">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 hidden sm:inline" />
            </button>

            {/* Dropdown Menu */}
            <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-xl py-1 text-xs hidden group-hover:block z-50">
              <div className="px-3 py-2 border-b border-slate-800">
                <p className="font-semibold text-slate-200">{user?.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => setActiveTab('settings')}
                className="w-full text-left px-3 py-2 text-slate-300 hover:bg-slate-800 flex items-center space-x-2 cursor-pointer"
              >
                <span>Security Settings</span>
              </button>
              <button
                onClick={lockVault}
                className="w-full text-left px-3 py-2 text-slate-300 hover:bg-slate-800 flex items-center space-x-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Lock Vault Now</span>
              </button>
              <div className="border-t border-slate-800 my-1" />
              <button
                id="logout-btn"
                onClick={logout}
                className="w-full text-left px-3 py-2 text-rose-400 hover:bg-rose-500/10 flex items-center space-x-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 py-2 bg-slate-950 border-t border-slate-800 animate-in slide-in-from-top-2 duration-150">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              placeholder="Search vault (e.g. Google, bank, email)..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && window.location.hash !== '#vault') {
                  setActiveTab('vault');
                }
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

