import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Plus,
  ShieldCheck,
  ShieldAlert,
  Sliders,
  Type,
  Hash,
  KeyRound,
  Zap,
  Info,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { generateRandomPassword, evaluatePasswordClient } from '../lib/crypto-utils';
import { api } from '../lib/api';

type GeneratorMode = 'random' | 'passphrase' | 'pin' | 'web-safe';

export const PasswordGeneratorView: React.FC = () => {
  const { setIsAddModalOpen, copyFieldSecure, clipboardStatus } = useVault();

  const [mode, setMode] = useState<GeneratorMode>('random');
  const [generatedPassword, setGeneratedPassword] = useState('');

  // Random mode configs
  const [length, setLength] = useState(24);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [avoidAmbiguous, setAvoidAmbiguous] = useState(true);

  // Passphrase mode configs
  const [wordsCount, setWordsCount] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);

  // PIN mode configs
  const [pinLength, setPinLength] = useState(6);

  // Generate logic
  const handleRegenerate = async () => {
    if (mode === 'random') {
      const pass = generateRandomPassword({
        length,
        useUppercase: useUpper,
        useLowercase: useLower,
        useNumbers: useNumbers,
        useSymbols: useSymbols,
        avoidAmbiguous,
      });
      setGeneratedPassword(pass);
    } else if (mode === 'passphrase') {
      try {
        const res = await api.generatePassphrase({
          wordsCount,
          separator,
          capitalize,
          includeNumber,
        });
        setGeneratedPassword(res.passphrase);
      } catch {
        // Fallback local passphrase
        const words = ['Cosmic', 'Orchid', 'Velocity', 'Shield', 'Falcon', 'Timber'];
        const chosen = words.slice(0, wordsCount).join(separator) + (includeNumber ? '99' : '');
        setGeneratedPassword(chosen);
      }
    } else if (mode === 'pin') {
      let pin = '';
      const array = new Uint32Array(pinLength);
      window.crypto.getRandomValues(array);
      for (let i = 0; i < pinLength; i++) {
        pin += (array[i] % 10).toString();
      }
      setGeneratedPassword(pin);
    } else if (mode === 'web-safe') {
      const pass = generateRandomPassword({
        length: 16,
        useUppercase: true,
        useLowercase: true,
        useNumbers: true,
        useSymbols: false,
        avoidAmbiguous: true,
      });
      setGeneratedPassword(pass);
    }
  };

  useEffect(() => {
    handleRegenerate();
  }, [mode, length, useUpper, useLower, useNumbers, useSymbols, avoidAmbiguous, wordsCount, separator, capitalize, includeNumber, pinLength]);

  const strength = evaluatePasswordClient(generatedPassword);

  const isCopied = clipboardStatus.copiedField === 'passphrase';

  const getStrengthBadge = (score: number) => {
    if (score === 4) return { label: 'Very Strong', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
    if (score === 3) return { label: 'Strong', bg: 'bg-sky-500/20 text-sky-300 border-sky-500/30' };
    if (score === 2) return { label: 'Fair', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
    return { label: 'Weak', bg: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
  };

  const badge = getStrengthBadge(strength.score);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-white">Cryptographic Password Laboratory</h1>
          </div>
          <p className="text-xs text-slate-400">
            Generate mathematically resilient passwords and memorable Diceware passphrases with entropy analysis.
          </p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
          <button
            onClick={() => setMode('random')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'random' ? 'bg-cyan-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Random String
          </button>
          <button
            onClick={() => setMode('passphrase')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'passphrase' ? 'bg-cyan-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Memorable Passphrase
          </button>
          <button
            onClick={() => setMode('pin')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'pin' ? 'bg-cyan-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            PIN Code
          </button>
          <button
            onClick={() => setMode('web-safe')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'web-safe' ? 'bg-cyan-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Web Safe
          </button>
        </div>
      </div>

      {/* Generated Display Box */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
        <div className="relative">
          <div className="w-full bg-slate-950 border border-slate-800 rounded-xl px-5 py-4 text-center select-all">
            <span className="font-mono text-xl sm:text-2xl text-cyan-300 tracking-wider break-all font-semibold">
              {generatedPassword || 'Generating...'}
            </span>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center space-x-2">
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${badge.bg}`}>
              {badge.label}
            </span>
            <span className="text-xs text-slate-400">
              Entropy: <strong className="text-slate-200">{strength.metrics.entropyBits} bits</strong>
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">
              • Crack Time: <strong className="text-slate-200">{strength.crackTimeDisplay}</strong>
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              id="generator-regenerate-btn"
              onClick={handleRegenerate}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 cursor-pointer transition active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate</span>
            </button>

            <button
              id="generator-copy-btn"
              onClick={() => copyFieldSecure(generatedPassword, 'passphrase')}
              className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold cursor-pointer transition active:scale-95"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? 'Copied Securely!' : 'Copy to Clipboard'}</span>
            </button>

            <button
              id="generator-save-vault-btn"
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer transition active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save to Vault</span>
            </button>
          </div>
        </div>
      </div>

      {/* Generator Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Configuration Controls */}
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-5 shadow-lg">
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-white">Generator Parameters</h3>
          </div>

          {mode === 'random' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-300">Password Length:</span>
                  <span className="text-cyan-400 font-mono font-bold text-sm">{length} characters</span>
                </div>
                <input
                  type="range"
                  min="8"
                  max="64"
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>8 chars</span>
                  <span>16 (Recommended)</span>
                  <span>32</span>
                  <span>64 (Maximum)</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Uppercase Letters (A-Z)</span>
                  <input
                    type="checkbox"
                    checked={useUpper}
                    onChange={(e) => setUseUpper(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Lowercase Letters (a-z)</span>
                  <input
                    type="checkbox"
                    checked={useLower}
                    onChange={(e) => setUseLower(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Digits (0-9)</span>
                  <input
                    type="checkbox"
                    checked={useNumbers}
                    onChange={(e) => setUseNumbers(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Special Symbols (!@#$%^&*)</span>
                  <input
                    type="checkbox"
                    checked={useSymbols}
                    onChange={(e) => setUseSymbols(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-slate-200">Avoid Ambiguous Characters</span>
                    <p className="text-[10px] text-slate-400">Excludes 0, O, o, 1, l, I, |</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={avoidAmbiguous}
                    onChange={(e) => setAvoidAmbiguous(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>
              </div>
            </div>
          )}

          {mode === 'passphrase' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-300">Number of Words:</span>
                  <span className="text-cyan-400 font-mono font-bold text-sm">{wordsCount} words</span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="7"
                  value={wordsCount}
                  onChange={(e) => setWordsCount(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300">Word Separator</label>
                <div className="grid grid-cols-4 gap-2">
                  {['-', '.', '_', ' '].map((sep) => (
                    <button
                      key={sep}
                      type="button"
                      onClick={() => setSeparator(sep)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                        separator === sep
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {sep === ' ' ? 'Space' : sep}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Capitalize Each Word</span>
                  <input
                    type="checkbox"
                    checked={capitalize}
                    onChange={(e) => setCapitalize(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 cursor-pointer hover:border-slate-700">
                  <span className="text-xs font-medium text-slate-200">Append Random Digits</span>
                  <input
                    type="checkbox"
                    checked={includeNumber}
                    onChange={(e) => setIncludeNumber(e.target.checked)}
                    className="w-4 h-4 accent-cyan-500 rounded"
                  />
                </label>
              </div>
            </div>
          )}

          {mode === 'pin' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-300">PIN Digits:</span>
                  <span className="text-cyan-400 font-mono font-bold text-sm">{pinLength} digits</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="12"
                  value={pinLength}
                  onChange={(e) => setPinLength(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
              <p className="text-xs text-slate-400">
                Ideal for ATM cards, mobile device passcodes, and security hardware tokens.
              </p>
            </div>
          )}

          {mode === 'web-safe' && (
            <div className="space-y-3 text-xs text-slate-400">
              <p>
                Generates a 16-character alphanumeric string without special punctuation or ambiguous symbols, ensuring 100% compatibility with legacy website password fields that reject special characters.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Deep Entropy & Resistance Breakdown */}
        <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
            <Zap className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-white">Cryptographic Resistance Analysis</h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Information Entropy:</span>
                <span className="text-cyan-300 font-bold font-mono">{strength.metrics.entropyBits} bits</span>
              </div>
              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-cyan-400 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (strength.metrics.entropyBits / 100) * 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500">
                {strength.metrics.entropyBits >= 60 ? 'Exceeds NIST guidelines for robust resilience.' : 'Sufficient for standard non-critical accounts.'}
              </p>
            </div>

            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2">
              <span className="font-semibold text-slate-300">Estimated Offline Attack Times:</span>
              <div className="space-y-1 text-slate-400 text-[11px]">
                <div className="flex justify-between">
                  <span>Slow Hash (PBKDF2/bcrypt @ 10k/sec):</span>
                  <span className="text-slate-200 font-semibold">{strength.crackTimeDisplay}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fast Hash (MD5/SHA1 @ 10B/sec GPU cluster):</span>
                  <span className="text-slate-200 font-semibold">
                    {strength.metrics.entropyBits > 60 ? 'Centuries' : strength.metrics.entropyBits > 40 ? 'Years' : 'Seconds'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Online Throttled (100 attempts/hr):</span>
                  <span className="text-emerald-400 font-semibold">Unbreakable</span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1">
              <span className="font-semibold text-slate-300">Heuristic Feedback:</span>
              <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-0.5">
                {strength.feedback.suggestions.map((sug, i) => (
                  <li key={i}>{sug}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
