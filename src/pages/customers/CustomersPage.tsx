import React, { useEffect, useState } from 'react';
import { Phone, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Customer } from '../../types/database';

export const CustomersPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    setLoading(true);
    supabase
      .from('customers')
      .select('*')
      .eq('shop_id', profile.shop_id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setCustomers(data as Customer[]);
        setLoading(false);
      });
  }, [profile?.shop_id]);

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.includes(q);
  });

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('admin.customers')}</h1>

      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('common.search')}
          className="w-full min-h-[44px] pl-9 pr-3 border border-gray-300 rounded-lg text-sm"
        />
      </div>

      {loading ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.loading')}</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.no_data')}</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((c) => (
            <div key={c.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between bg-white">
              <div>
                <p className="font-bold text-gray-900">{c.name}</p>
                <p className="text-xs text-gray-600">{c.phone}</p>
              </div>
              <a href={`tel:${c.phone}`} className="p-2.5 border border-gray-200 rounded-lg text-blue-600" aria-label={t('common.call')}>
                <Phone className="w-4 h-4" />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
