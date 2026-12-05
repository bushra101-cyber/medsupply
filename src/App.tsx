import React, { useState } from 'react';
import { Layout, NavPage } from './components/Layout';
import { ProfileModal, SettingsModal } from './components/SettingsProfileModals';
import { MedSupplyProvider } from './context/MedSupplyContext';
import { ForecastsPage } from './pages/ForecastsPage';
import { InventoryPage } from './pages/InventoryPage';
import { OverviewPage } from './pages/OverviewPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransfersPage } from './pages/TransfersPage';

const MedSupplyShell: React.FC = () => {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [inventorySubTab, setInventorySubTab] = useState<'stock' | 'expiry'>('stock');
  const [highlightProposalKey, setHighlightProposalKey] = useState<string | undefined>(
    undefined
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleNavigate = (
    page: NavPage,
    options?: {
      inventorySubTab?: 'stock' | 'expiry';
      highlightProposalKey?: string;
    }
  ) => {
    setActivePage(page);
    if (page === 'inventory') {
      setInventorySubTab(options?.inventorySubTab ?? 'stock');
    }
    if (page === 'transfers') {
      setHighlightProposalKey(options?.highlightProposalKey);
    } else {
      setHighlightProposalKey(undefined);
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={(p) => handleNavigate(p)}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenProfile={() => setProfileOpen(true)}
    >
      {activePage === 'overview' && <OverviewPage onNavigate={handleNavigate} />}
      {activePage === 'inventory' && <InventoryPage initialSubTab={inventorySubTab} />}
      {activePage === 'forecasts' && <ForecastsPage onNavigate={(p) => handleNavigate(p)} />}
      {activePage === 'transfers' && (
        <TransfersPage highlightProposalKey={highlightProposalKey} />
      )}
      {activePage === 'procurement' && <ProcurementPage />}
      {activePage === 'reports' && <ReportsPage />}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </Layout>
  );
};

export function App() {
  return (
    <MedSupplyProvider>
      <MedSupplyShell />
    </MedSupplyProvider>
  );
}

export default App;
