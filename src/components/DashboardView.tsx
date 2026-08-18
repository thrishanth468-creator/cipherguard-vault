import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Copy,
  AlertOctagon,
  KeyRound,
  Wand2,
  Sparkles,
  RefreshCw,
  Clock,
  ArrowRight,
  TrendingUp,
  Fingerprint,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { api } from '../lib/api';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

export const DashboardView: React.FC = () => {
  const {
    items,
    summary,
    setActiveTab,
    setSelectedHygieneFilter,
    setQuickFixItem,
    runBreachScan,
    isScanningBreaches,
  } = useVault();

  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);

  // Fetch AI CISO advice
  const fetchAdvice = async () => {
    if (!summary) return;
    setLoadingAi(true);
    try {
      const weakItems = items.filter(i => i.isWeak || i.reuseCount > 0 || i.isBreached).map(i => i.title);
      const res = await api.getAIRemediationAdvice(summary, weakItems.slice(0, 5));
      setAiAdvice(res.advice);
    } catch {
      setAiAdvice('Prioritize updating compromised passwords, replacing duplicates with passphrases, and enabling 2FA on banking portals.');
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    if (summary && items.length > 0 && !aiAdvice) {
      fetchAdvice();
    }
  }, [summary, items.length]);

  // Chart data: Strength breakdown
  const strengthCounts = [
    { name: 'Very Weak', count: items.filter(i => i.strength?.score === 0).length, color: '#f43f5e' },
    { name: 'Weak', count: items.filter(i => i.strength?.score === 1).length, color: '#fb7185' },
    { name: 'Fair', count: items.filter(i => i.strength?.score === 2).length, color: '#fbbf24' },
    { name: 'Good', count: items.filter(i => i.strength?.score === 3).length, color: '#38bdf8' },
    { name: 'Strong', count: items.filter(i => i.strength?.score === 4).length, color: '#10b981' },
  ].filter(d => d.count > 0);

  // Category breakdown data
  const categoryMap: Record<string, number> = {};
  items.forEach(i => {
    categoryMap[i.category] = (categoryMap[i.category] || 0) + 1;
  });
  const categoryData = Object.entries(categoryMap).map(([name, count]) => ({ name, count }));

  // Priority action items (breached first, then reused, then weak)
  const urgentFixItems = items
    .filter(i => i.isBreached || i.reuseCount > 0 || i.isWeak)
    .sort((a, b) => (b.isBreached ? 2 : 0) + (b.reuseCount > 0 ? 1 : 0) - ((a.isBreached ? 2 : 0) + (a.reuseCount > 0 ? 1 : 0)))
    .slice(0, 4);

  const score = summary?.overallScore || 0;
  const grade = summary?.grade || 'N/A';

  const getScoreGradient = (val: number) => {
    if (val >= 85) return 'from-emerald-500 to-teal-400';
    if (val >= 70) return 'from-blue-500 to-cyan-400';
    if (val >= 50) return 'from-amber-500 to-orange-400';
    return 'from-rose-600 to-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-xl backdrop-blur-md relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-white">
              Security Intelligence & Hygiene
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              Live Auditor
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            Real-time continuous audit of your encrypted credentials. Detecting reused passwords, dictionary weaknesses, and data breach exposures.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 shrink-0 relative z-10">
          <button
            id="dashboard-run-scan-btn"
            onClick={runBreachScan}
            disabled={isScanningBreaches}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer shadow-md disabled:opacity-50 min-h-[38px]"
          >
            <RefreshCw className={`w-4 h-4 text-cyan-400 ${isScanningBreaches ? 'animate-spin' : ''}`} />
            <span>{isScanningBreaches ? 'Scanning...' : 'Scan Breaches'}</span>
          </button>

          <button
            id="dashboard-view-audit-btn"
            onClick={() => setActiveTab('audit')}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white transition cursor-pointer shadow-lg shadow-cyan-500/20 min-h-[38px]"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Full Audit</span>
          </button>
        </div>
      </div>

      {/* Main Score & Core Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Health Score Card */}
        <div className="md:col-span-1 bg-slate-900/90 border border-slate-800 p-4 sm:p-6 rounded-xl sm:rounded-2xl flex flex-col justify-between items-center text-center shadow-lg relative overflow-hidden">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Vault Health Score</p>

          <div className="relative my-3 sm:my-4 flex items-center justify-center">
            {/* SVG Circular Progress Meter */}
            <svg className="w-28 h-28 sm:w-36 sm:h-36 transform -rotate-90">
              <circle
                cx="72"
                cy="72"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                className="text-slate-800"
                fill="transparent"
              />
              <circle
                cx="72"
                cy="72"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                className={`text-cyan-500 transition-all duration-1000 ease-out`}
                fill="transparent"
                strokeDasharray={364.4}
                strokeDashoffset={364.4 - (364.4 * score) / 100}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl sm:text-4xl font-extrabold bg-gradient-to-r ${getScoreGradient(score)} bg-clip-text text-transparent`}>
                {score}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                Grade {grade}
              </span>
            </div>
          </div>

          <div className="w-full text-xs text-slate-400 border-t border-slate-800/80 pt-3 flex justify-between items-center">
            <span>{summary?.healthyCount || 0} of {items.length} healthy</span>
            <span className={score >= 70 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-semibold'}>
              {score >= 70 ? 'Good Standing' : 'Action Needed'}
            </span>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Card 1: Breached */}
          <div
            onClick={() => {
              setSelectedHygieneFilter('breached');
              setActiveTab('vault');
            }}
            className={`p-4 sm:p-5 rounded-xl sm:rounded-2xl border transition-all cursor-pointer hover:scale-[1.01] flex flex-col justify-between ${
              (summary?.breachedCount || 0) > 0
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-slate-900/90 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Breached (HIBP)</span>
              <div className={`p-1.5 sm:p-2 rounded-xl ${(summary?.breachedCount || 0) > 0 ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-400'}`}>
                <AlertOctagon className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">{summary?.breachedCount || 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {(summary?.breachedCount || 0) > 0 ? 'Exposed in known leaks' : 'No breached credentials'}
              </p>
            </div>
            <div className="text-[11px] font-medium text-cyan-400 flex items-center space-x-1">
              <span>Review leaked credentials</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </div>

          {/* Card 2: Reused Passwords */}
          <div
            onClick={() => {
              setSelectedHygieneFilter('reused');
              setActiveTab('vault');
            }}
            className={`p-4 sm:p-5 rounded-xl sm:rounded-2xl border transition-all cursor-pointer hover:scale-[1.01] flex flex-col justify-between ${
              (summary?.reusedCount || 0) > 0
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-slate-900/90 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Reused Passwords</span>
              <div className={`p-1.5 sm:p-2 rounded-xl ${(summary?.reusedCount || 0) > 0 ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-400'}`}>
                <Copy className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">{summary?.reusedCount || 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {(summary?.reusedCount || 0) > 0 ? 'Credential stuffing risk' : 'Zero duplicate passwords'}
              </p>
            </div>
            <div className="text-[11px] font-medium text-cyan-400 flex items-center space-x-1">
              <span>View reuse clusters</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </div>

          {/* Card 3: Weak / Short Passwords */}
          <div
            onClick={() => {
              setSelectedHygieneFilter('weak');
              setActiveTab('vault');
            }}
            className={`p-4 sm:p-5 rounded-xl sm:rounded-2xl border transition-all cursor-pointer hover:scale-[1.01] flex flex-col justify-between ${
              (summary?.weakCount || 0) > 0
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-slate-900/90 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Weak Credentials</span>
              <div className={`p-1.5 sm:p-2 rounded-xl ${(summary?.weakCount || 0) > 0 ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-400'}`}>
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">{summary?.weakCount || 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Score &le; 1 or length &lt; 10 chars
              </p>
            </div>
            <div className="text-[11px] font-medium text-cyan-400 flex items-center space-x-1">
              <span>Upgrade weak passwords</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </div>

          {/* Card 4: Stale / Old Passwords */}
          <div
            onClick={() => {
              setSelectedHygieneFilter('old');
              setActiveTab('vault');
            }}
            className="p-4 sm:p-5 rounded-xl sm:rounded-2xl border bg-slate-900/90 border-slate-800 text-slate-300 transition-all cursor-pointer hover:scale-[1.01] flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Old ({'>'} 90 Days)</span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-slate-800 text-slate-400">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">{summary?.oldCount || 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">Not rotated in 3+ months</p>
            </div>
            <div className="text-[11px] font-medium text-cyan-400 flex items-center space-x-1">
              <span>Inspect stale accounts</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </div>

          {/* Card 5: 2FA Protection Rate */}
          <div className="p-4 sm:p-5 rounded-xl sm:rounded-2xl border bg-slate-900/90 border-slate-800 text-slate-300 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">2FA Protection</span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-slate-800 text-emerald-400">
                <Fingerprint className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {items.length > 0 ? Math.round((items.filter(i => i.twoFactorEnabled).length / items.length) * 100) : 0}%
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {items.filter(i => i.twoFactorEnabled).length} of {items.length} have 2FA
              </p>
            </div>
            <div className="text-[11px] text-slate-500">Multi-factor barrier</div>
          </div>

          {/* Card 6: Strong Passwords */}
          <div className="p-4 sm:p-5 rounded-xl sm:rounded-2xl border bg-slate-900/90 border-slate-800 text-slate-300 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">High Entropy</span>
              <div className="p-1.5 sm:p-2 rounded-xl bg-slate-800 text-cyan-400">
                <KeyRound className="w-4 h-4" />
              </div>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-extrabold text-white">{summary?.strongCount || 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">Cryptographically robust</p>
            </div>
            <div className="text-[11px] text-emerald-400 font-medium">Brute-force resistant</div>
          </div>
        </div>
      </div>

      {/* AI CISO Remediation Advisory Widget */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-500/20 p-5 rounded-2xl shadow-lg relative overflow-hidden">
        <div className="flex items-start space-x-3.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span>AI Security Advisor (CISO Insights)</span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-mono">Gemini 3.7</span>
              </h3>
              <button
                onClick={fetchAdvice}
                disabled={loadingAi}
                className="text-xs text-indigo-300 hover:text-white flex items-center space-x-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingAi ? 'animate-spin' : ''}`} />
                <span>Refresh Advice</span>
              </button>
            </div>
            <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line pt-1">
              {loadingAi ? (
                <span className="text-slate-400 animate-pulse flex items-center space-x-2">
                  <span>Analyzing vault vulnerability patterns with AI...</span>
                </span>
              ) : (
                aiAdvice || 'Review your vault health and update high-risk accounts immediately.'
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Urgent Fixes & Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Critical Action Items List */}
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-5 h-5 text-rose-400" />
              <h2 className="font-bold text-base text-white">Critical Hygiene Action Center</h2>
            </div>
            <span className="text-xs text-slate-400">
              {urgentFixItems.length} urgent items
            </span>
          </div>

          {urgentFixItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <ShieldCheck className="w-12 h-12 text-emerald-400 mx-auto" />
              <p className="font-semibold text-slate-200">No Critical Vulnerabilities Found!</p>
              <p className="text-xs text-slate-500">
                All credentials have healthy entropy, zero duplicate reuses, and no known breach exposures.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {urgentFixItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl flex items-center justify-between gap-3 hover:border-slate-700 transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-sm text-slate-200 truncate">{item.title}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {item.category}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {item.isBreached && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30 flex items-center space-x-1">
                          <AlertOctagon className="w-3 h-3" />
                          <span>Breached ({item.breachCount || 1}x)</span>
                        </span>
                      )}
                      {item.reuseCount > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30 flex items-center space-x-1">
                          <Copy className="w-3 h-3" />
                          <span>Reused in {item.reuseCount} accounts</span>
                        </span>
                      )}
                      {item.isWeak && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                          Weak Password
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    id={`quick-fix-btn-${item.id}`}
                    onClick={() => setQuickFixItem(item)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-semibold shrink-0 cursor-pointer transition active:scale-95"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Quick Fix</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Charts & Distribution */}
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-6 shadow-lg">
          <div>
            <h2 className="font-bold text-base text-white flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>Password Strength & Category Analytics</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">Visual breakdown of password resilience and account categories</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Strength Chart */}
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
              <p className="text-xs font-semibold text-slate-300 mb-2">Strength Distribution</p>
              <div className="h-44">
                {strengthCounts.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={strengthCounts}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={30}
                        outerRadius={55}
                        paddingAngle={4}
                      >
                        {strengthCounts.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                        itemStyle={{ color: '#e2e8f0' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">No items</div>
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-2 text-[10px] text-slate-400 mt-1">
                {strengthCounts.map((s) => (
                  <span key={s.name} className="flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                    <span>{s.name}: {s.count}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Category Chart */}
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
              <p className="text-xs font-semibold text-slate-300 mb-2">Category Breakdown</p>
              <div className="h-44">
                {categoryData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                        itemStyle={{ color: '#e2e8f0' }}
                      />
                      <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">No items</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
