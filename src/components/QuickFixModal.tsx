import React, { useState, useEffect } from 'react';
import {
  X,
  Wand2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { generateRandomPassword, evaluatePasswordClient } from '../lib/crypto-utils';
import confetti from 'canvas-confetti';

export const QuickFixModal: React.FC = () => {
  const { quickFixItem, setQuickFixItem, updateItem } = useVault();

  const [newPassword, setNewPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (quickFixItem) {
      setNewPassword(
        generateRandomPassword({
          length: 22,
          useUppercase: true,
          useLowercase: true,
          useNumbers: true,
          useSymbols: true,
          avoidAmbiguous: true,
        })
      );
      setCopied(false);
    }
  }, [quickFixItem]);

  if (!quickFixItem) return null;

  const strength = evaluatePasswordClient(newPassword);

  const handleRegenerate = () => {
    setNewPassword(
      generateRandomPassword({
        length: 22,
        useUppercase: true,
        useLowercase: true,
        useNumbers: true,
        useSymbols: true,
        avoidAmbiguous: true,
      })
    );
    setCopied(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(newPassword);
    setCopied(true);
  };

  const handleApplyFix = async () => {
    setIsSaving(true);
    try {
      await updateItem(quickFixItem.id, {
        password: newPassword,
      });

      // Confetti celebration!
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch {}

      setQuickFixItem(null);
    } catch (err) {
      console.error('Failed to update item:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Hygiene Remediation Wizard</h2>
              <p className="text-[11px] text-slate-400">Replace vulnerable password for {quickFixItem.title}</p>
            </div>
          </div>
          <button
            onClick={() => setQuickFixItem(null)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Issue Summary */}
          <div className="p-3.5 bg-rose-950/20 border border-rose-500/30 rounded-xl space-y-1.5 text-xs text-rose-300">
            <div className="font-bold flex items-center space-x-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Vulnerabilities Detected:</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-rose-200">
              {quickFixItem.isBreached && (
                <li>Exposed in Have I Been Pwned breach records ({quickFixItem.breachCount}x occurrences)</li>
              )}
              {quickFixItem.reuseCount > 0 && (
                <li>Reused across {quickFixItem.reuseCount} other accounts ({quickFixItem.reusePeers.join(', ')})</li>
              )}
              {quickFixItem.isWeak && <li>Weak character variety and low entropy bit strength</li>}
            </ul>
          </div>

          {/* Step 1: New Generated Password */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs font-semibold text-slate-300">
              <span>1. Generated High-Entropy Replacement:</span>
              <button
                onClick={handleRegenerate}
                className="text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Regenerate</span>
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-mono text-cyan-300 tracking-wider font-semibold truncate select-all">
                {newPassword}
              </div>
              <button
                id="quick-fix-copy-btn"
                onClick={handleCopy}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition ${
                  copied
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
                }`}
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Score: Very Strong ({strength.metrics.entropyBits} bits)</span>
              </span>
              <span>Est. Crack Time: <strong>{strength.crackTimeDisplay}</strong></span>
            </div>
          </div>

          {/* Step 2: Instruction */}
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1 text-xs text-slate-300">
            <span className="font-semibold text-white">2. Action Required:</span>
            <p className="text-[11px] text-slate-400">
              Copy this new password and change it on <strong>{quickFixItem.title}</strong>{' '}
              {quickFixItem.url && (
                <a
                  href={quickFixItem.url.startsWith('http') ? quickFixItem.url : `https://${quickFixItem.url}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:underline inline-flex items-center space-x-0.5 ml-1"
                >
                  <span>(Open site)</span>
                  <ExternalLink className="w-3 h-3 inline" />
                </a>
              )}
              . Then click Apply Fix below to update your encrypted vault.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-800">
            <button
              onClick={() => setQuickFixItem(null)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="apply-quick-fix-btn"
              onClick={handleApplyFix}
              disabled={isSaving}
              className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50 transition active:scale-95"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSaving ? 'Encrypting & Saving...' : 'Save & Secure Vault Item'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
