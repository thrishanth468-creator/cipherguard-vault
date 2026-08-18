import React, { useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  ExternalLink,
  Edit2,
  Trash2,
  Wand2,
  Star,
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  AlertTriangle,
  Clock,
  Fingerprint,
  Plus,
  ArrowUpDown,
  Layers,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { DecryptedVaultItem } from '../types';

export const VaultListView: React.FC = () => {
  const {
    filteredItems,
    selectedCategory,
    setSelectedCategory,
    selectedHygieneFilter,
    setSelectedHygieneFilter,
    searchQuery,
    setEditingItem,
    setQuickFixItem,
    deleteItem,
    setIsAddModalOpen,
    copyFieldSecure,
    clipboardStatus,
    addItem,
  } = useVault();

  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [sortBy, setSortBy] = useState<'title' | 'vulnerability' | 'date' | 'strength'>('vulnerability');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const togglePasswordVisibility = (id: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDuplicate = async (item: DecryptedVaultItem) => {
    await addItem({
      title: `${item.title} (Copy)`,
      url: item.url,
      username: item.username,
      password: item.password,
      category: item.category,
      notes: item.notes,
      twoFactorEnabled: item.twoFactorEnabled,
      tags: item.tags,
      isFavorite: false,
    });
  };

  // Sort items
  const sortedItems = [...filteredItems].sort((a, b) => {
    if (sortBy === 'title') {
      return sortOrder === 'asc' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title);
    }
    if (sortBy === 'vulnerability') {
      return sortOrder === 'asc'
        ? a.vulnerabilityScore - b.vulnerabilityScore
        : b.vulnerabilityScore - a.vulnerabilityScore;
    }
    if (sortBy === 'strength') {
      return sortOrder === 'asc'
        ? (a.strength?.score || 0) - (b.strength?.score || 0)
        : (b.strength?.score || 0) - (a.strength?.score || 0);
    }
    if (sortBy === 'date') {
      return sortOrder === 'asc'
        ? new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }
    return 0;
  });

  const getStrengthColor = (score: number) => {
    if (score === 0) return 'bg-rose-600 text-rose-300';
    if (score === 1) return 'bg-rose-500 text-rose-200';
    if (score === 2) return 'bg-amber-500 text-amber-200';
    if (score === 3) return 'bg-sky-500 text-sky-200';
    return 'bg-emerald-500 text-emerald-200';
  };

  const getStrengthLabel = (score: number) => {
    if (score === 0) return 'Very Weak';
    if (score === 1) return 'Weak';
    if (score === 2) return 'Fair';
    if (score === 3) return 'Good';
    return 'Strong';
  };

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
        <div className="flex items-center space-x-2 text-xs text-slate-400 flex-wrap gap-y-2">
          <span className="font-semibold text-slate-200">
            Showing {sortedItems.length} of {filteredItems.length} items
          </span>

          {selectedCategory !== 'All' && (
            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300 border border-slate-700">
              Category: {selectedCategory}
            </span>
          )}

          {selectedHygieneFilter !== 'all' && (
            <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/20 uppercase font-semibold text-[10px]">
              Filter: {selectedHygieneFilter}
            </span>
          )}

          {(selectedCategory !== 'All' || selectedHygieneFilter !== 'all' || searchQuery) && (
            <button
              onClick={() => {
                setSelectedCategory('All');
                setSelectedHygieneFilter('all');
              }}
              className="text-cyan-400 hover:underline ml-1 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Sort Select */}
        <div className="flex items-center space-x-2">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-400">Sort by:</span>
          <select
            id="vault-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="vulnerability">Risk / Vulnerability (Highest First)</option>
            <option value="strength">Password Strength (Weakest First)</option>
            <option value="title">Account Name (A-Z)</option>
            <option value="date">Recently Updated</option>
          </select>
          <button
            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            className="p-1.5 bg-slate-800 text-slate-300 hover:text-white rounded-lg text-xs"
            title="Toggle sort direction"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {sortedItems.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <KeyRound className="w-12 h-12 text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-200">No matching credentials found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchQuery
                ? `No passwords match "${searchQuery}". Try a different keyword.`
                : 'Your encrypted vault is empty. Add your first credential or load sample data.'}
            </p>
          </div>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-semibold shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Credential</span>
          </button>
        </div>
      ) : (
        /* Vault Item Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedItems.map((item) => {
            const isPasswordVisible = !!visiblePasswords[item.id];
            const isUsernameCopied =
              clipboardStatus.copiedField === 'username' && clipboardStatus.copiedId === item.id;
            const isPasswordCopied =
              clipboardStatus.copiedField === 'password' && clipboardStatus.copiedId === item.id;

            return (
              <div
                key={item.id}
                id={`vault-card-${item.id}`}
                className={`bg-slate-900/90 border rounded-2xl p-5 space-y-4 shadow-lg transition-all duration-200 hover:border-slate-700 ${
                  item.isBreached
                    ? 'border-rose-500/40 bg-rose-950/10'
                    : item.reuseCount > 0
                    ? 'border-amber-500/30'
                    : 'border-slate-800'
                }`}
              >
                {/* Header: Title, Category, URL, Actions */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-bold text-base text-white truncate">{item.title}</h3>
                      {item.isFavorite && (
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                      )}
                    </div>
                    {item.url && (
                      <a
                        href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-cyan-400 hover:underline flex items-center space-x-1 truncate max-w-xs"
                      >
                        <span className="truncate">{item.url.replace(/^https?:\/\//, '')}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      {item.category}
                    </span>
                    {item.twoFactorEnabled && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center space-x-1">
                        <Fingerprint className="w-3 h-3" />
                        <span>2FA</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Hygiene Risk Badges */}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {item.isBreached && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30 flex items-center space-x-1">
                      <AlertOctagon className="w-3 h-3 text-rose-400" />
                      <span>Exposed in Breaches ({item.breachCount || 1}x)</span>
                    </span>
                  )}

                  {item.reuseCount > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30 flex items-center space-x-1 cursor-help"
                      title={`Reused in: ${item.reusePeers.join(', ')}`}
                    >
                      <Copy className="w-3 h-3 text-amber-400" />
                      <span>Reused across {item.reuseCount + 1} accounts</span>
                    </span>
                  )}

                  {item.isWeak && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30 flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-amber-400" />
                      <span>Weak ({item.strength?.metrics.entropyBits || 0} bits)</span>
                    </span>
                  )}

                  {item.isOld && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700 flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>{item.ageDays} days old</span>
                    </span>
                  )}
                </div>

                {/* Credentials Details Box */}
                <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-3 space-y-2.5">
                  {/* Username row */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Username:</span>
                    <div className="flex items-center space-x-2 max-w-[70%]">
                      <span className="text-slate-200 font-mono truncate select-all">{item.username || '(none)'}</span>
                      {item.username && (
                        <button
                          id={`copy-user-${item.id}`}
                          onClick={() => copyFieldSecure(item.username, 'username', item.id)}
                          className="p-1 text-slate-400 hover:text-slate-200 rounded cursor-pointer"
                          title="Copy Username"
                        >
                          {isUsernameCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Password row */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Password:</span>
                    <div className="flex items-center space-x-1.5 max-w-[70%]">
                      <span className="text-slate-200 font-mono tracking-wider truncate">
                        {isPasswordVisible ? item.password : '••••••••••••••••'}
                      </span>

                      <button
                        onClick={() => togglePasswordVisibility(item.id)}
                        className="p-1 text-slate-400 hover:text-slate-200 rounded cursor-pointer"
                        title={isPasswordVisible ? 'Hide Password' : 'Show Password'}
                      >
                        {isPasswordVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        id={`copy-pass-${item.id}`}
                        onClick={() => copyFieldSecure(item.password, 'password', item.id)}
                        className="p-1 text-slate-400 hover:text-cyan-400 rounded cursor-pointer relative"
                        title="Secure Copy Password (auto-clears)"
                      >
                        {isPasswordCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Strength Bar */}
                  <div className="space-y-1 pt-1 border-t border-slate-900">
                    <div className="flex justify-between items-center text-[10px] text-slate-400">
                      <span>Strength: <strong className="text-slate-200">{getStrengthLabel(item.strength?.score || 0)}</strong></span>
                      <span>Crack time: {item.strength?.crackTimeDisplay || 'N/A'}</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden flex gap-0.5">
                      {[0, 1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`flex-1 h-full rounded-sm transition-colors ${
                            (item.strength?.score || 0) >= step
                              ? getStrengthColor(item.strength?.score || 0).split(' ')[0]
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Notes preview if present */}
                {item.notes && (
                  <p className="text-xs text-slate-400 italic bg-slate-950/40 px-2.5 py-1.5 rounded-lg border border-slate-800/50 truncate">
                    {item.notes}
                  </p>
                )}

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  {/* Quick Fix Button if vulnerable */}
                  {(item.isBreached || item.reuseCount > 0 || item.isWeak) ? (
                    <button
                      id={`card-quickfix-${item.id}`}
                      onClick={() => setQuickFixItem(item)}
                      className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 border border-cyan-500/30 font-semibold cursor-pointer transition"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Quick Fix</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center space-x-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Hygiene Optimal</span>
                    </span>
                  )}

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleDuplicate(item)}
                      className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg cursor-pointer"
                      title="Duplicate Credential"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      id={`edit-item-${item.id}`}
                      onClick={() => setEditingItem(item)}
                      className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded-lg cursor-pointer"
                      title="Edit Credential"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {deleteConfirmId === item.id ? (
                      <div className="flex items-center space-x-1 bg-rose-950/80 px-2 py-0.5 rounded-lg border border-rose-500/30">
                        <span className="text-[10px] text-rose-300">Delete?</span>
                        <button
                          onClick={() => {
                            deleteItem(item.id);
                            setDeleteConfirmId(null);
                          }}
                          className="text-[10px] text-rose-400 hover:underline font-bold cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(null)}
                          className="text-[10px] text-slate-400 hover:underline cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        id={`delete-item-${item.id}`}
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer"
                        title="Delete Credential"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
