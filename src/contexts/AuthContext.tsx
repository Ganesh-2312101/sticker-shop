import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile, Shop, ShopSettings } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  shop: Shop | null;
  settings: ShopSettings | null;
  loading: boolean;
  isPinLocked: boolean;
  unlockPin: (pin: string) => boolean;
  setPinLock: (pin: string | null) => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const PIN_STORAGE_KEY = 'sticker_shop_pin_hash';

function simpleHash(pin: string): string {
  let hash = 0;
  for (let i = 0; i < pin.length; i++) {
    hash = (hash << 5) - hash + pin.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPinLocked, setIsPinLocked] = useState<boolean>(() => Boolean(localStorage.getItem(PIN_STORAGE_KEY)));

  const loadUserData = useCallback(async (uid: string) => {
    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();

    if (prof) {
      setProfile(prof as Profile);
      const [{ data: shopData }, { data: settingsData }] = await Promise.all([
        supabase.from('shops').select('*').eq('id', prof.shop_id).single(),
        supabase.from('shop_settings').select('*').eq('shop_id', prof.shop_id).single(),
      ]);
      if (shopData) setShop(shopData as Shop);
      if (settingsData) setSettings(settingsData as ShopSettings);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        loadUserData(s.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        loadUserData(s.user.id);
      } else {
        setProfile(null);
        setShop(null);
        setSettings(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUserData]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setShop(null);
    setSettings(null);
    setIsPinLocked(false);
  };

  const unlockPin = (pin: string): boolean => {
    const stored = localStorage.getItem(PIN_STORAGE_KEY);
    if (!stored || stored === simpleHash(pin)) {
      setIsPinLocked(false);
      return true;
    }
    return false;
  };

  const setPinLock = (pin: string | null) => {
    if (pin) {
      localStorage.setItem(PIN_STORAGE_KEY, simpleHash(pin));
    } else {
      localStorage.removeItem(PIN_STORAGE_KEY);
      setIsPinLocked(false);
    }
  };

  const refreshProfile = async () => {
    if (user) await loadUserData(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        shop,
        settings,
        loading,
        isPinLocked,
        unlockPin,
        setPinLock,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
