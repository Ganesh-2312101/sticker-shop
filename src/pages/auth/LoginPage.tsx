import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';

export const LoginPage: React.FC = () => {
  const { signIn, signOut, isPinLocked, unlockPin, session } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const { error: err } = await signIn(email.trim(), password);
    setLoading(false);
    if (err) {
      setError(t('auth.invalid_credentials'));
    } else {
      navigate('/');
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError(t('auth.email') + ' ' + t('common.required'));
      return;
    }
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (err) setError(err.message);
    else setInfo(t('auth.reset_sent'));
  };

  const handlePinUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockPin(pin)) {
      navigate('/');
    } else {
      setError(lang === 'ta' ? 'தவறான PIN' : 'Invalid PIN');
      setPin('');
    }
  };

  if (session && isPinLocked) {
    return (
      <div className="min-h-screen bg-white flex flex-col justify-center px-4 py-8">
        <div className="max-w-sm w-full mx-auto border border-gray-200 rounded-lg p-6">
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
              className="px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg"
            >
              {lang === 'ta' ? 'EN' : 'தமிழ்'}
            </button>
          </div>
          <div className="flex flex-col items-center mb-6">
            <div className="w-14 h-14 bg-gray-900 text-white rounded-lg flex items-center justify-center mb-3">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">{t('auth.pin_lock')}</h1>
          </div>
          <form onSubmit={handlePinUnlock} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={t('auth.enter_pin')}
              className="w-full text-center text-2xl tracking-widest px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
              required
            />
            {error && <p className="text-sm text-red-600 text-center">{error}</p>}
            <button
              type="submit"
              className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg"
            >
              {t('auth.unlock')}
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="w-full min-h-[44px] text-sm text-gray-600 hover:text-gray-900"
            >
              {t('auth.logout')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col justify-center px-4 py-8">
      <div className="max-w-sm w-full mx-auto border border-gray-200 rounded-lg p-6">
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
            className="px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-lg bg-gray-50"
          >
            {lang === 'ta' ? 'EN' : 'தமிழ்'}
          </button>
        </div>

        <div className="flex flex-col items-center mb-6">
          <img src="/icons/logo.png" alt="Selvan Stickers Logo" className="w-24 h-24 mb-3 rounded-lg object-contain" />
          <h1 className="text-xl font-bold text-gray-900 text-center">Selvan Stickers</h1>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.email')}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
              required
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.password')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-500"
                aria-label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-green-600">{info}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
          >
            <LogIn className="w-5 h-5" />
            {loading ? t('auth.logging_in') : t('auth.login')}
          </button>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-sm text-blue-600 hover:underline"
            >
              {t('auth.forgot_password')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
