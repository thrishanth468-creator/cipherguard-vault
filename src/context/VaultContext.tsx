import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { DecryptedVaultItem, VaultHygieneSummary, CategoryType, HygieneFilter, ViewTab } from '../types';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';
import { copySecureToClipboard } from '../lib/crypto-utils';

interface ClipboardStatus {
  copiedField: 'username' | 'password' | 'passphrase' | null;
  copiedId: string | null;
  secondsRemaining: number;
}

interface VaultContextType {
  items: DecryptedVaultItem[];
  summary: VaultHygieneSummary | null;
  isLoading: boolean;
  isScanningBreaches: boolean;
  activeTab: ViewTab;
  setActiveTab: (tab: ViewTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: CategoryType | 'All';
  setSelectedCategory: (category: CategoryType | 'All') => void;
  selectedHygieneFilter: HygieneFilter;
  setSelectedHygieneFilter: (filter: HygieneFilter) => void;
  filteredItems: DecryptedVaultItem[];
  clipboardStatus: ClipboardStatus;
  refreshVault: () => Promise<void>;
  addItem: (item: Partial<DecryptedVaultItem>) => Promise<void>;
  updateItem: (id: string, item: Partial<DecryptedVaultItem>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  runBreachScan: () => Promise<void>;
  copyFieldSecure: (text: string, field: 'username' | 'password' | 'passphrase', id?: string) => Promise<void>;
  quickFixItem: DecryptedVaultItem | null;
  setQuickFixItem: (item: DecryptedVaultItem | null) => void;
  editingItem: DecryptedVaultItem | null;
  setEditingItem: (item: DecryptedVaultItem | null) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

export const VaultProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated, user, isLocked } = useAuth();

  const [items, setItems] = useState<DecryptedVaultItem[]>([]);
  const [summary, setSummary] = useState<VaultHygieneSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isScanningBreaches, setIsScanningBreaches] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ViewTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | 'All'>('All');
  const [selectedHygieneFilter, setSelectedHygieneFilter] = useState<HygieneFilter>('all');

  const [editingItem, setEditingItem] = useState<DecryptedVaultItem | null>(null);
  const [quickFixItem, setQuickFixItem] = useState<DecryptedVaultItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const [clipboardStatus, setClipboardStatus] = useState<ClipboardStatus>({
    copiedField: null,
    copiedId: null,
    secondsRemaining: 0,
  });

  const refreshVault = useCallback(async () => {
    if (!isAuthenticated || isLocked) return;
    setIsLoading(true);
    try {
      const data = await api.getVaultItems();
      setItems(data.items);
      setSummary(data.summary);
    } catch (err) {
      console.error('Failed to load vault items:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, isLocked]);

  useEffect(() => {
    if (isAuthenticated && !isLocked) {
      refreshVault();
    } else {
      setItems([]);
      setSummary(null);
    }
  }, [isAuthenticated, isLocked, refreshVault]);

  // Countdown timer for clipboard self-destruct
  useEffect(() => {
    if (clipboardStatus.secondsRemaining <= 0) return;

    const timer = setInterval(() => {
      setClipboardStatus(prev => {
        if (prev.secondsRemaining <= 1) {
          return { copiedField: null, copiedId: null, secondsRemaining: 0 };
        }
        return { ...prev, secondsRemaining: prev.secondsRemaining - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [clipboardStatus.secondsRemaining]);

  const copyFieldSecure = async (text: string, field: 'username' | 'password' | 'passphrase', id?: string) => {
    const clearSeconds = user?.settings?.clipboardClearSeconds || 30;
    const success = await copySecureToClipboard(text, clearSeconds, () => {
      setClipboardStatus({ copiedField: null, copiedId: null, secondsRemaining: 0 });
    });

    if (success) {
      setClipboardStatus({
        copiedField: field,
        copiedId: id || null,
        secondsRemaining: clearSeconds,
      });
    }
  };

  const addItem = async (payload: Partial<DecryptedVaultItem>) => {
    await api.createVaultItem(payload);
    await refreshVault();
    setIsAddModalOpen(false);
  };

  const updateItem = async (id: string, payload: Partial<DecryptedVaultItem>) => {
    await api.updateVaultItem(id, payload);
    await refreshVault();
    setEditingItem(null);
    setQuickFixItem(null);
  };

  const deleteItem = async (id: string) => {
    await api.deleteVaultItem(id);
    await refreshVault();
  };

  const runBreachScan = async () => {
    setIsScanningBreaches(true);
    try {
      const result = await api.batchBreachScan();
      setItems(result.items);
      setSummary(result.summary);
    } catch (err) {
      console.error('Breach scan error:', err);
    } finally {
      setIsScanningBreaches(false);
    }
  };

  // Filter items logic
  const filteredItems = items.filter(item => {
    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchUser = item.username.toLowerCase().includes(q);
      const matchUrl = item.url.toLowerCase().includes(q);
      const matchNotes = (item.notes || '').toLowerCase().includes(q);
      const matchTags = (item.tags || []).some(t => t.toLowerCase().includes(q));
      if (!matchTitle && !matchUser && !matchUrl && !matchNotes && !matchTags) {
        return false;
      }
    }

    // 2. Category Filter
    if (selectedCategory !== 'All' && item.category !== selectedCategory) {
      return false;
    }

    // 3. Hygiene Filter
    if (selectedHygieneFilter === 'at-risk') {
      return item.isWeak || item.reuseCount > 0 || !!item.isBreached || item.isOld;
    }
    if (selectedHygieneFilter === 'reused') {
      return item.reuseCount > 0;
    }
    if (selectedHygieneFilter === 'weak') {
      return item.isWeak;
    }
    if (selectedHygieneFilter === 'breached') {
      return !!item.isBreached;
    }
    if (selectedHygieneFilter === 'old') {
      return item.isOld;
    }
    if (selectedHygieneFilter === 'no-2fa') {
      return !item.twoFactorEnabled && (item.category === 'Banking' || item.category === 'Work');
    }
    if (selectedHygieneFilter === 'favorites') {
      return !!item.isFavorite;
    }

    return true;
  });

  return (
    <VaultContext.Provider
      value={{
        items,
        summary,
        isLoading,
        isScanningBreaches,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        selectedHygieneFilter,
        setSelectedHygieneFilter,
        filteredItems,
        clipboardStatus,
        refreshVault,
        addItem,
        updateItem,
        deleteItem,
        runBreachScan,
        copyFieldSecure,
        quickFixItem,
        setQuickFixItem,
        editingItem,
        setEditingItem,
        isAddModalOpen,
        setIsAddModalOpen,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
};

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
}
