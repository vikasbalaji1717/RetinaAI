import React, { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from './api/client';
import Layout from './components/Layout';
import { SettingsProvider } from './context/SettingsContext';
import AnalyticsPage from './pages/AnalyticsPage';
import ModelInfoPage from './pages/ModelInfoPage';
import NewScreeningPage from './pages/NewScreeningPage';
import OverviewPage from './pages/OverviewPage';
import ScreeningHistoryPage from './pages/ScreeningHistoryPage';
import SettingsPage from './pages/SettingsPage';

const PAGE_META = {
  overview: {
    title: 'Operational Overview',
    subtitle: 'Real-time screening registry summary and system health',
  },
  'new-screening': {
    title: 'New Retinal Screening',
    subtitle: 'Upload a retinal fundus image for five-class diabetic retinopathy analysis',
  },
  history: {
    title: 'Screening History',
    subtitle: 'Searchable SQLite registry of completed retinal screenings',
  },
  analytics: {
    title: 'Screening Analytics',
    subtitle: 'Observed grade distributions, volume trends, and checkpoint evaluation metrics',
  },
  'model-info': {
    title: 'Model Information',
    subtitle: 'ResNet-50 architecture, APTOS 2019 preprocessing pipeline, and evaluation metrics',
  },
  settings: {
    title: 'Application Settings',
    subtitle: 'Display preferences, backend service diagnostics, and data governance',
  },
};

function getInitialPage() {
  const hash = window.location.hash.replace(/^#/, '');
  return PAGE_META[hash] ? hash : 'overview';
}

function RetinaAIApp() {
  const [activePage, setActivePage] = useState(getInitialPage);
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const navigate = useCallback((pageId) => {
    if (!PAGE_META[pageId]) return;
    setActivePage(pageId);
    if (window.location.hash !== `#${pageId}`) {
      window.location.hash = pageId;
    }
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const next = window.location.hash.replace(/^#/, '');
      if (PAGE_META[next]) {
        setActivePage(next);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const timer = window.setInterval(refreshHealth, 30000);
    return () => window.clearInterval(timer);
  }, [refreshHealth]);

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage health={health} onNavigate={navigate} />;
      case 'new-screening':
        return <NewScreeningPage health={health} onNavigate={navigate} />;
      case 'history':
        return <ScreeningHistoryPage onNavigate={navigate} />;
      case 'analytics':
        return <AnalyticsPage onNavigate={navigate} />;
      case 'model-info':
        return <ModelInfoPage />;
      case 'settings':
        return <SettingsPage health={health} onHealthUpdated={setHealth} />;
      default:
        return <OverviewPage health={health} onNavigate={navigate} />;
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={navigate}
      pageMeta={PAGE_META[activePage]}
      health={health}
      healthLoading={healthLoading}
      onRefreshHealth={refreshHealth}
    >
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <RetinaAIApp />
    </SettingsProvider>
  );
}
