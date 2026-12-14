import React, { useEffect, useState } from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import type { Material } from '../../types/database';

export const InventoryPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const { dataVersion, bumpDataVersion } = useSync();

  const [materials, setMaterials] = useState<Material[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('Vinyl');
  const [colour, setColour] = useState('');
  const [unit, setUnit] = useState<Material['unit']>('rolls');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('2');

  useEffect(() => {
    if (!profile?.shop_id) return;
    supabase
      .from('materials')
      .select('*')
      .eq('shop_id', profile.shop_id)
      .order('material_name')
      .then(({ data }) => {
        if (data) setMaterials(data as Material[]);
      });
  }, [profile?.shop_id, dataVersion]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.shop_id || !name.trim()) return;
    await supabase.from('materials').insert({
      shop_id: profile.shop_id,
      material_name: name.trim(),
      material_type: type,
      colour: colour || null,
      unit,
      current_stock: parseFloat(stock) || 0,
      minimum_stock: parseFloat(minStock) || 0,
    });
    setName('');
    setColour('');
    setShowAdd(false);
    bumpDataVersion();
  };

  const adjustStock = async (mat: Material, delta: number) => {
    if (!profile?.shop_id) return;
    const next = Math.max(0, mat.current_stock + delta);
    await supabase.from('materials').update({ current_stock: next }).eq('id', mat.id);
    await supabase.from('stock_movements').insert({
      shop_id: profile.shop_id,
      material_id: mat.id,
      movement_type: delta > 0 ? 'purchase' : 'usage',
      quantity: Math.abs(delta),
      created_by: profile.id,
    });
    bumpDataVersion();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('admin.inventory')}</h1>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="min-h-[40px] px-3 bg-blue-600 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
        >
          <Plus className="w-4 h-4" />
          {t('common.save')}
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="border border-gray-200 rounded-lg p-3 space-y-3 bg-gray-50">
          <input type="text" required placeholder="Material Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[44px] px-3 border border-gray-300 rounded-lg bg-white" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Type (Vinyl, Reflective)" value={type} onChange={(e) => setType(e.target.value)} className="min-h-[44px] px-3 border border-gray-300 rounded-lg bg-white" />
            <input type="text" placeholder="Colour" value={colour} onChange={(e) => setColour(e.target.value)} className="min-h-[44px] px-3 border border-gray-300 rounded-lg bg-white" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={unit} onChange={(e) => setUnit(e.target.value as Material['unit'])} className="min-h-[44px] px-2 border border-gray-300 rounded-lg bg-white">
              <option value="rolls">Rolls</option>
              <option value="metres">Metres</option>
              <option value="sheets">Sheets</option>
              <option value="pieces">Pieces</option>
            </select>
            <input type="number" placeholder="Stock" value={stock} onChange={(e) => setStock(e.target.value)} className="min-h-[44px] px-3 border border-gray-300 rounded-lg bg-white" />
            <input type="number" placeholder="Min" value={minStock} onChange={(e) => setMinStock(e.target.value)} className="min-h-[44px] px-3 border border-gray-300 rounded-lg bg-white" />
          </div>
          <button type="submit" className="w-full min-h-[44px] bg-green-600 text-white font-semibold rounded-lg">
            {t('common.save')}
          </button>
        </form>
      )}

      <div className="space-y-2">
        {materials.map((m) => {
          const isLow = m.current_stock <= m.minimum_stock;
          return (
            <div key={m.id} className={`border rounded-lg p-3 flex items-center justify-between bg-white ${isLow ? 'border-orange-300 bg-orange-50/30' : 'border-gray-200'}`}>
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-gray-900">{m.material_name}</p>
                  {isLow && <AlertTriangle className="w-4 h-4 text-orange-600" />}
                </div>
                <p className="text-xs text-gray-500">{m.material_type} {m.colour ? `• ${m.colour}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => adjustStock(m, -1)} className="w-9 h-9 border border-gray-300 rounded-lg font-bold">-</button>
                <span className="text-sm font-bold min-w-[56px] text-center">{m.current_stock} {m.unit}</span>
                <button type="button" onClick={() => adjustStock(m, 1)} className="w-9 h-9 border border-gray-300 rounded-lg font-bold">+</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
