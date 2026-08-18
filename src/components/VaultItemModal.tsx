import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  ShieldCheck,
  Building,
  Briefcase,
  Globe,
  GraduationCap,
  ShoppingCart,
  Film,
  Folder,
  Star,
  Fingerprint,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { DecryptedVaultItem, CategoryType } from '../types';
import { generateRandomPassword, evaluatePasswordClient } from '../lib/crypto-utils';

export const VaultItemModal: React.FC = () => {
  const { isAddModalOpen, setIsAddModalOpen, editingItem, setEditingItem, addItem, updateItem } = useVault();

  const isOpen = isAddModalOpen || !!editingItem;

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [category, setCategory] = useState<CategoryType>('Other');
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [tagsInput, setTagsInput] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [genLength, setGenLength] = useState(20);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [genAvoidAmbiguous, setGenAvoidAmbiguous] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [copiedPass, setCopiedPass] = useState(false);

  // Populate on edit
  useEffect(() => {
    if (editingItem) {
      setTitle(editingItem.title || '');
      setUrl(editingItem.url || '');
      setUsername(editingItem.username || '');
      setPassword(editingItem.password || '');
      setCategory(editingItem.category || 'Other');
      setNotes(editingItem.notes || '');
      setIsFavorite(!!editingItem.isFavorite);
      setTwoFactorEnabled(!!editingItem.twoFactorEnabled);
      setTagsInput((editingItem.tags || []).join(', '));
    } else {
      // New item defaults
      setTitle('');
      setUrl('');
      setUsername('');
      setPassword(generateRandomPassword({
        length: 20,
        useUppercase: true,
        useLowercase: true,
        useNumbers: true,
        useSymbols: true,
        avoidAmbiguous: true,
      }));
      setCategory('Work');
      setNotes('');
      setIsFavorite(false);
      setTwoFactorEnabled(false);
      setTagsInput('');
    }
  }, [editingItem, isAddModalOpen]);

  if (!isOpen) return null;

  const strength = evaluatePasswordClient(password);

  const handleGenerate = () => {
    const newPass = generateRandomPassword({
      length: genLength,
      useUppercase: genUpper,
      useLowercase: genLower,
      useNumbers: genNumbers,
      useSymbols: genSymbols,
      avoidAmbiguous: genAvoidAmbiguous,
    });
    setPassword(newPass);
  };

  const handleClose = () => {
    setIsAddModalOpen(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !password) return;

    setIsSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        title: title.trim(),
        url: url.trim(),
        username: username.trim(),
        password,
        category,
        notes: notes.trim(),
        isFavorite,
        twoFactorEnabled,
        tags,
      };

      if (editingItem) {
        await updateItem(editingItem.id, payload);
      } else {
        await addItem(payload);
      }
      handleClose();
    } catch (err) {
      console.error('Save failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const categories: Array<{ label: CategoryType; icon: any }> = [
    { label: 'Banking', icon: Building },
    { label: 'Work', icon: Briefcase },
    { label: 'Social', icon: Globe },
    { label: 'Education', icon: GraduationCap },
    { label: 'Shopping', icon: ShoppingCart },
    { label: 'Entertainment', icon: Film },
    { label: 'Other', icon: Folder },
  ];

  const getStrengthColor = (score: number) => {
    if (score === 0) return 'bg-rose-600';
    if (score === 1) return 'bg-rose-500';
    if (score === 2) return 'bg-amber-500';
    if (score === 3) return 'bg-sky-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {editingItem ? 'Edit Credential' : 'Add Encrypted Credential'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Data will be secured with AES-256-GCM authenticated encryption
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Row 1: Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Service / App Name <span className="text-cyan-400">*</span>
              </label>
              <input
                id="vault-item-title-input"
                type="text"
                required
                placeholder="e.g. GitHub, Chase Bank, Slack"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Category</label>
              <select
                id="vault-item-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {categories.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Website URL & Username */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Website URL</label>
              <input
                id="vault-item-url-input"
                type="text"
                placeholder="https://example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Username / Email</label>
              <input
                id="vault-item-username-input"
                type="text"
                placeholder="user@example.com"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Password Section */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Password <span className="text-cyan-400">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowGenerator(!showGenerator)}
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 cursor-pointer font-medium"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{showGenerator ? 'Hide Generator' : 'Generate Strong Password'}</span>
              </button>
            </div>

            <div className="relative">
              <input
                id="vault-item-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter or generate password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-20 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                  title="Toggle visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(password);
                    setCopiedPass(true);
                    setTimeout(() => setCopiedPass(false), 2000);
                  }}
                  className="p-1 text-slate-400 hover:text-cyan-400 cursor-pointer"
                  title="Copy password"
                >
                  {copiedPass ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Live Strength & Entropy Meter */}
            {password && (
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {strength.score >= 3 ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-amber-400" />
                    )}
                    <span className="font-semibold text-slate-200">
                      {strength.score === 4
                        ? 'Very Strong'
                        : strength.score === 3
                        ? 'Strong'
                        : strength.score === 2
                        ? 'Fair'
                        : 'Weak'}
                    </span>
                    <span className="text-slate-400">({strength.metrics.entropyBits} bits entropy)</span>
                  </div>
                  <span className="text-slate-400">Crack time: <strong className="text-slate-200">{strength.crackTimeDisplay}</strong></span>
                </div>

                <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden flex gap-0.5">
                  {[0, 1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`flex-1 h-full rounded-sm ${
                        strength.score >= step ? getStrengthColor(strength.score) : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>

                {strength.feedback.warning && (
                  <p className="text-[11px] text-amber-300 font-medium">{strength.feedback.warning}</p>
                )}
              </div>
            )}

            {/* Embedded Generator Controls */}
            {showGenerator && (
              <div className="p-3.5 bg-slate-950/80 rounded-xl border border-cyan-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">Length: {genLength} chars</span>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-xs hover:bg-cyan-500/30 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Regenerate</span>
                  </button>
                </div>

                <input
                  type="range"
                  min="8"
                  max="48"
                  value={genLength}
                  onChange={(e) => {
                    setGenLength(Number(e.target.value));
                    handleGenerate();
                  }}
                  className="w-full accent-cyan-500 cursor-pointer"
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-300">
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genUpper}
                      onChange={(e) => {
                        setGenUpper(e.target.checked);
                        handleGenerate();
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>A-Z (Upper)</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genLower}
                      onChange={(e) => {
                        setGenLower(e.target.checked);
                        handleGenerate();
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>a-z (Lower)</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genNumbers}
                      onChange={(e) => {
                        setGenNumbers(e.target.checked);
                        handleGenerate();
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>0-9 (Numbers)</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genSymbols}
                      onChange={(e) => {
                        setGenSymbols(e.target.checked);
                        handleGenerate();
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>!@#$ (Symbols)</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer col-span-2">
                    <input
                      type="checkbox"
                      checked={genAvoidAmbiguous}
                      onChange={(e) => {
                        setGenAvoidAmbiguous(e.target.checked);
                        handleGenerate();
                      }}
                      className="accent-cyan-500 rounded"
                    />
                    <span>Avoid Ambiguous (1, l, 0, O)</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Security Features: 2FA & Favorite */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <label className="flex items-center space-x-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer hover:border-slate-700">
              <input
                type="checkbox"
                checked={twoFactorEnabled}
                onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
              />
              <div className="flex items-center space-x-2">
                <Fingerprint className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-slate-200">2FA Protected Account</span>
              </div>
            </label>

            <label className="flex items-center space-x-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer hover:border-slate-700">
              <input
                type="checkbox"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
              />
              <div className="flex items-center space-x-2">
                <Star className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-semibold text-slate-200">Mark as Favorite</span>
              </div>
            </label>
          </div>

          {/* Tags & Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Tags (comma separated)</label>
            <input
              type="text"
              placeholder="e.g. dev, primary, finance, personal"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Encrypted Notes & Recovery Info</label>
            <textarea
              rows={2}
              placeholder="Private notes, pin numbers, or security question answers..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="save-vault-item-submit-btn"
              disabled={isSaving || !title.trim() || !password}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50 transition"
            >
              {isSaving ? 'Encrypting & Storing...' : editingItem ? 'Save Changes' : 'Encrypt & Add to Vault'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
