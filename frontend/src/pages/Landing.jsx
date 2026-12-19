import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useAppState } from '../lib/useAppState';
import { useAuth } from '../lib/AuthContext';
import AuthCard from '../components/AuthCard';
import AppShell from '../components/layout/AppShell';
import SearchPage from './SearchPage';
import LibraryPage from './LibraryPage';
import ListsPage from './ListsPage';
import TrendingPage from './TrendingPage';
import ProfilePage from './ProfilePage';
import AuroraTitle from '../components/layout/AuroraTitle';

export default function Landing() {
  const appState = useAppState();
  const { user, isAuthenticated, logout } = useAuth();
  const wasAuthenticated = useRef(isAuthenticated);
  const [slowLoad, setSlowLoad] = useState(false);

  const [currentPage, setCurrentPage] = useState(() => {
    localStorage.removeItem('noctis_current_tab');
    return sessionStorage.getItem('noctis_current_tab') || 'search';
  });

  useEffect(() => {
    sessionStorage.setItem('noctis_current_tab', currentPage);
  }, [currentPage]);

  // Sempre que o usuário efetuar um novo login, inicia na aba Explorar ('search')
  useEffect(() => {
    if (!wasAuthenticated.current && isAuthenticated) {
      sessionStorage.setItem('noctis_current_tab', 'search');
      setCurrentPage('search');
    }
    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated]);

  // Aviso discreto se o servidor gratuito do Render estiver acordando
  useEffect(() => {
    if (!isAuthenticated || appState.initialLoaded) {
      setSlowLoad(false);
      return;
    }
    const timer = setTimeout(() => setSlowLoad(true), 8000);
    return () => clearTimeout(timer);
  }, [isAuthenticated, appState.initialLoaded]);

  const handleSairDoSistema = () => {
    appState.logout();
    logout();
    sessionStorage.removeItem('noctis_current_tab');
    localStorage.removeItem('noctis_current_tab');
    setCurrentPage('search');
  };

  if (isAuthenticated && !appState.initialLoaded) {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-center font-main">
        <div aria-hidden="true" className="cosmos-scrim-login" />
        <div className="relative z-10 flex flex-col items-center gap-4 text-center px-6">
          <Loader2 className="w-8 h-8 text-purple-300 animate-spin" />
          <p className="text-white/80 text-sm tracking-wide">Localizando sua galáxia...</p>
          {slowLoad && (
            <p className="text-white/45 text-xs max-w-xs leading-relaxed">
              O servidor gratuito está acordando. Isso pode levar até 1 minuto no primeiro acesso.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    const renderPage = () => {
      switch (currentPage) {
        case 'search':   return <SearchPage appState={appState} />;
        case 'library':  return <LibraryPage appState={appState} />;
        case 'lists':    return <ListsPage appState={appState} />;
        case 'trending': return <TrendingPage appState={appState} />;
        case 'profile':  return <ProfilePage appState={appState} />;
        default:         return <SearchPage appState={appState} />;
      }
    };

    return (
      <AppShell
        user={{ ...(user || { name: 'Explorador' }), ...(appState.state.user || {}) }}
        library={appState.state.library}
        onLogout={handleSairDoSistema}
        currentPage={currentPage}
        onNavigate={setCurrentPage}
      >
        {renderPage()}
      </AppShell>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-y-auto overflow-x-hidden overscroll-y-none flex flex-col items-center font-main">
      <div aria-hidden="true" className="cosmos-scrim-login" />

      <div className="relative my-auto flex flex-col items-center w-full py-3 sm:py-10 px-4" style={{ zIndex: 2 }}>
        <motion.div
          className="mb-3 sm:mb-8 text-center"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <AuroraTitle maxWidth={600} />
        </motion.div>

        <div className="relative w-full max-w-md mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6 }}
          >
            <AuthCard />
          </motion.div>
        </div>

        <p className="mt-4 sm:mt-8 w-full max-w-xs sm:max-w-none text-center text-white/30 text-[10px] sm:text-xs tracking-widest leading-relaxed">
          © 2026 AURORA — Rastreie suas conquistas entre as estrelas
        </p>
      </div>
    </div>
  );
}