import React, { useEffect, useState } from 'react';
import {
  History,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Info,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { AuditLogItem } from '../types';

export const AuditLogView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await api.getAuditLogs();
      setLogs(res.logs || []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getSeverityBadge = (severity: string) => {
    if (severity === 'critical') {
      return {
        bg: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        icon: AlertOctagon,
      };
    }
    if (severity === 'warning') {
      return {
        bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        icon: AlertTriangle,
      };
    }
    if (severity === 'success') {
      return {
        bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        icon: ShieldCheck,
      };
    }
    return {
      bg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
      icon: Info,
    };
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl shadow-xl flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <History className="w-6 h-6 text-cyan-400" />
            <h1 className="text-xl font-bold text-white">Security & Cryptographic Audit Trail</h1>
          </div>
          <p className="text-xs text-slate-400">
            Immutable log of all authentication events, encryption operations, key rotations, and vault exports.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={isLoading}
          className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Log list */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        {isLoading ? (
          <div className="py-12 text-center text-slate-400 text-xs animate-pulse">
            Loading security logs...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-xs">
            No audit logs recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {logs.map((log) => {
              const badge = getSeverityBadge(log.severity);
              const Icon = badge.icon;
              const dateStr = new Date(log.timestamp).toLocaleString();

              return (
                <div key={log.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="flex items-start space-x-3 min-w-0">
                    <div className={`p-2 rounded-xl border shrink-0 ${badge.bg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-slate-200">{log.action}</span>
                        <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded border ${badge.bg}`}>
                          {log.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 break-words">{log.details}</p>
                    </div>
                  </div>

                  <div className="text-right text-[11px] text-slate-500 shrink-0 flex items-center space-x-1">
                    <Clock className="w-3 h-3" />
                    <span>{dateStr}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
