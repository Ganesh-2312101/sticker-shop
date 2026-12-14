import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  ClipboardList,
  Wallet,
  History,
  Settings,
  Wifi,
  WifiOff,
  RefreshCw,
  Bell,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { GlobalVoiceAssistant } from '../common/GlobalVoiceAssistant';

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, shop } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { isOnline, isSyncing, pendingCount } = useSync();
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'admin';
  const homePath = isAdmin ? '/admin' : '/operator';

  const navItems = [
    { to: homePath, icon: Home, label: t('common.home') },
    { to: '/orders', icon: ClipboardList, label: t('common.orders') },
    { to: isAdmin ? '/reports' : '/closing', icon: Wallet, label: t('common.accounts') },
    { to: '/history/income', icon: History, label: t('common.history') },
    { to: '/settings/profile', icon: Settings, label: t('common.settings') },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-3 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-base sm:text-lg text-gray-900 truncate">
            {shop?.shop_name || t('app_name')}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/sync')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border ${
              isOnline
                ? 'bg-green-50 text-green-700 border-green-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
            title={isOnline ? t('sync.online') : t('sync.offline')}
          >
            {isSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : isOnline ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isOnline ? t('sync.online') : t('sync.offline')}
            </span>
            {pendingCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 bg-orange-600 text-white rounded-full text-[10px]">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="p-2 text-gray-600 hover:text-gray-900 rounded-lg border border-gray-200"
            aria-label={t('admin.notifications')}
          >
            <Bell className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
            className="px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-800"
          >
            {lang === 'ta' ? 'EN' : 'தமிழ்'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 py-4 pb-24">
        {children}
      </main>

      {/* Fixed Bottom Navigation */}
      <GlobalVoiceAssistant />
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200 safe-bottom">
        <div className="max-w-5xl mx-auto grid grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-2 min-h-[56px] text-xs font-medium transition-colors ${
                    isActive ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'
                  }`
                }
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate max-w-[68px]">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
