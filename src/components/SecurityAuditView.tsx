import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  Copy,
  AlertTriangle,
  Clock,
  Fingerprint,
  RefreshCw,
  Wand2,
  Lock,
  ExternalLink,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { DecryptedVaultItem } from '../types';

export const SecurityAuditView: React.FC = () => {
  const {
    items,
    summary,
    runBreachScan,
    isScanningBreaches,
    setQuickFixItem,
    setEditingItem,
  } = useVault();

  const [auditTab, setAuditTab] = useState<'all' | 'breaches' | 'reused' | 'weak' | 'stale' | '2fa'>('all');

  // Groups of reused passwords
  const reuseGroups: Record<string, DecryptedVaultItem[]> = {};
  items.forEach(item => {
    if (item.reuseCount > 0) {
      const key = item.password;
      if (!reuseGroups[key]) reuseGroups[key] = [];
      reuseGroups[key].push(item);
    }
  });

  const breachedItems = items.filter(i => i.isBreached);
  const weakItems = items.filter(i => i.isWeak);
  const staleItems = items.filter(i => i.isOld);
  const no2faHighValueItems = items.filter(i => !i.twoFactorEnabled && (i.category === 'Banking' || i.category === 'Work'));

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            <h1 className="text-xl font-bold text-white">Continuous Password Hygiene & Threat Audit</h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            In-depth cryptographic inspection of your credential vault. Identifying exposed passwords in Have I Been Pwned breaches, duplicate reuse clusters, and weak entropy vulnerabilities.
          </p>
        </div>

        <button
          id="run-full-hibp-scan-btn"
          onClick={runBreachScan}
          disabled={isScanningBreaches}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-white text-xs font-bold shadow-lg shadow-rose-500/20 cursor-pointer disabled:opacity-50 transition shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isScanningBreaches ? 'animate-spin' : ''}`} />
          <span>{isScanningBreaches ? 'Auditing 10B+ Breaches...' : 'Run Live HIBP Breach Scan'}</span>
        </button>
      </div>

      {/* k-Anonymity Privacy Guarantee Card */}
      <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl flex items-start space-x-3 text-xs text-slate-400">
        <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-200">How Breach Scanning Works (k-Anonymity Protocol):</p>
          <p>
            Your master password and individual passwords are <strong>never</strong> transmitted. CipherGuard computes a local SHA-1 hash and only queries the first 5 characters (e.g. <code>5BAA6</code>) from the Have I Been Pwned registry. The remaining 35 characters are compared locally in your browser/server memory.
          </p>
        </div>
      </div>

      {/* Filter Navigation Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setAuditTab('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === 'all'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Overview ({items.length})
        </button>

        <button
          onClick={() => setAuditTab('breaches')}
          className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === 'breaches'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              : 'text-slate-400 hover:text-rose-400'
          }`}
        >
          <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
          <span>Breached ({breachedItems.length})</span>
        </button>

        <button
          onClick={() => setAuditTab('reused')}
          className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === 'reused'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-amber-400'
          }`}
        >
          <Copy className="w-3.5 h-3.5 text-amber-400" />
          <span>Reused Clusters ({Object.keys(reuseGroups).length})</span>
        </button>

        <button
          onClick={() => setAuditTab('weak')}
          className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === 'weak'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-amber-400'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          <span>Weak ({weakItems.length})</span>
        </button>

        <button
          onClick={() => setAuditTab('stale')}
          className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === 'stale'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Stale &gt;90d ({staleItems.length})</span>
        </button>

        <button
          onClick={() => setAuditTab('2fa')}
          className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
            auditTab === '2fa'
              ? 'bg-slate-800 text-emerald-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Fingerprint className="w-3.5 h-3.5 text-emerald-400" />
          <span>Missing 2FA ({no2faHighValueItems.length})</span>
        </button>
      </div>

      {/* 1. Breaches Section */}
      {(auditTab === 'all' || auditTab === 'breaches') && (
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <AlertOctagon className="w-5 h-5 text-rose-500" />
              <h2 className="font-bold text-base text-white">Breached Credentials (HIBP Database)</h2>
            </div>
            <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
              {breachedItems.length} exposed
            </span>
          </div>

          {breachedItems.length === 0 ? (
            <div className="py-6 flex items-center space-x-3 text-xs text-emerald-400 bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Great job! No stored credentials match public data breaches. Run the live scan regularly to ensure ongoing protection.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {breachedItems.map(item => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-white text-sm">{item.title}</span>
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                        {item.username}
                      </span>
                    </div>
                    <p className="text-xs text-rose-300">
                      🚨 Exposed <strong>{item.breachCount || 1} times</strong> in confirmed dark-web dumps and public leaks. Threat actors can use credential stuffing to compromise this account.
                    </p>
                  </div>

                  <button
                    onClick={() => setQuickFixItem(item)}
                    className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shrink-0 cursor-pointer shadow-md transition active:scale-95"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Fix Compromised Password</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Reused Clusters Section */}
      {(auditTab === 'all' || auditTab === 'reused') && (
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Copy className="w-5 h-5 text-amber-400" />
              <h2 className="font-bold text-base text-white">Password Reuse Clusters</h2>
            </div>
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
              {Object.keys(reuseGroups).length} duplicate clusters
            </span>
          </div>

          {Object.keys(reuseGroups).length === 0 ? (
            <div className="py-6 flex items-center space-x-3 text-xs text-emerald-400 bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Pristine uniqueness! Every account in your vault has a completely distinct password.</span>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(reuseGroups).map(([pwd, groupItems], idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-slate-950/80 border border-amber-500/30 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-300 flex items-center space-x-1.5">
                      <Copy className="w-4 h-4 text-amber-400" />
                      <span>Identical Password Shared Across {groupItems.length} Accounts:</span>
                    </span>
                    <span className="text-[10px] text-slate-400">High Risk Factor</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {groupItems.map(item => (
                      <div
                        key={item.id}
                        className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-slate-200 truncate">{item.title}</p>
                          <p className="text-[11px] text-slate-400 truncate">{item.username || item.category}</p>
                        </div>
                        <button
                          onClick={() => setQuickFixItem(item)}
                          className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 hover:underline shrink-0 cursor-pointer"
                        >
                          Change
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Weak Passwords Section */}
      {(auditTab === 'all' || auditTab === 'weak') && (
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              <h2 className="font-bold text-base text-white">Weak & Low-Entropy Passwords</h2>
            </div>
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
              {weakItems.length} weak items
            </span>
          </div>

          {weakItems.length === 0 ? (
            <div className="py-6 flex items-center space-x-3 text-xs text-emerald-400 bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>All stored passwords meet or exceed high entropy standards.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {weakItems.map(item => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-slate-200 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-400">
                      Entropy: {item.strength?.metrics.entropyBits || 0} bits • {item.strength?.crackTimeDisplay}
                    </p>
                  </div>
                  <button
                    onClick={() => setQuickFixItem(item)}
                    className="px-3 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/30 cursor-pointer shrink-0"
                  >
                    Upgrade
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. Missing 2FA on High Value Accounts */}
      {(auditTab === 'all' || auditTab === '2fa') && (
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Fingerprint className="w-5 h-5 text-emerald-400" />
              <h2 className="font-bold text-base text-white">Missing 2FA on Critical Accounts (Banking & Work)</h2>
            </div>
            <span className="text-xs font-bold text-slate-400 bg-slate-800 px-2.5 py-1 rounded-full">
              {no2faHighValueItems.length} accounts
            </span>
          </div>

          {no2faHighValueItems.length === 0 ? (
            <div className="py-6 flex items-center space-x-3 text-xs text-emerald-400 bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>All high-priority financial and work accounts have Two-Factor Authentication recorded.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {no2faHighValueItems.map(item => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-xs font-bold text-slate-200 truncate">{item.title}</span>
                      <span className="text-[10px] bg-cyan-950 text-cyan-300 px-1.5 py-0.2 rounded font-semibold">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">Multi-factor authorization is highly recommended for financial assets.</p>
                  </div>
                  <button
                    onClick={() => setEditingItem(item)}
                    className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Enable 2FA
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
