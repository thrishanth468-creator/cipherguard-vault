/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { VaultProvider, useVault } from './context/VaultContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { VaultListView } from './components/VaultListView';
import { SecurityAuditView } from './components/SecurityAuditView';
import { PasswordGeneratorView } from './components/PasswordGeneratorView';
import { AuditLogView } from './components/AuditLogView';
import { SettingsView } from './components/SettingsView';
import { AuthModal } from './components/AuthModal';
import { VaultItemModal } from './components/VaultItemModal';
import { QuickFixModal } from './components/QuickFixModal';
import { MobileBottomNav } from './components/MobileBottomNav';

const AppLayout: React.FC = () => {
  const { isAuthenticated, isLocked } = useAuth();
  const { activeTab } = useVault();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Top Navigation Bar */}
      <Navbar />

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Navigation Sidebar (Desktop Static & Mobile Slide-Over) */}
        <Sidebar />

        {/* Dynamic Main Workspace Area (with bottom padding on mobile for bottom nav) */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && <DashboardView />}
            {activeTab === 'vault' && <VaultListView />}
            {activeTab === 'audit' && <SecurityAuditView />}
            {activeTab === 'generator' && <PasswordGeneratorView />}
            {activeTab === 'logs' && <AuditLogView />}
            {activeTab === 'settings' && <SettingsView />}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {isAuthenticated && !isLocked && <MobileBottomNav />}

      {/* Global Modals */}
      <AuthModal />
      {isAuthenticated && !isLocked && (
        <>
          <VaultItemModal />
          <QuickFixModal />
        </>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <VaultProvider>
        <AppLayout />
      </VaultProvider>
    </AuthProvider>
  );
}

