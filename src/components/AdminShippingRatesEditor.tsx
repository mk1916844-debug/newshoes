import React, { useMemo, useState } from 'react';
import { MapPin, Plus, RotateCcw, Save, Search, Trash2, Truck } from 'lucide-react';
import {
  buildDefaultShippingRates,
  EGYPT_GOVERNORATES,
  formatEGP,
  getShippingRegionsList,
  type StoreSettings,
} from '../types/store';

interface AdminShippingRatesEditorProps {
  settingsDraft: StoreSettings;
  onChangeDraft: (next: StoreSettings) => void;
  onQuickSave?: () => Promise<void>;
  saving?: boolean;
}

export const AdminShippingRatesEditor: React.FC<AdminShippingRatesEditorProps> = ({
  settingsDraft,
  onChangeDraft,
  onQuickSave,
  saving = false,
}) => {
  const [regionSearch, setRegionSearch] = useState('');
  const [newRegionName, setNewRegionName] = useState('');
  const [newRegionFee, setNewRegionFee] = useState(String(settingsDraft.defaultShippingFee || 75));
  const [customError, setCustomError] = useState('');

  const regionsList = useMemo(
    () => getShippingRegionsList(settingsDraft),
    [settingsDraft]
  );

  const filteredRegions = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    if (!q) return regionsList;
    return regionsList.filter((r) => r.name.toLowerCase().includes(q));
  }, [regionsList, regionSearch]);

  const currentRatesMap = useMemo(() => {
    const map: Record<string, number> = {};
    regionsList.forEach((r) => {
      map[r.name] = r.fee;
    });
    return map;
  }, [regionsList]);

  const handleRegionFeeChange = (regionName: string, rawVal: string) => {
    const numeric = Math.min(5000, Math.max(0, Math.round(Number(rawVal) || 0)));
    onChangeDraft({
      ...settingsDraft,
      shippingRates: {
        ...currentRatesMap,
        [regionName]: numeric,
      },
    });
  };

  const handleAddCustomRegion = () => {
    setCustomError('');
    const cleanName = newRegionName.trim();
    if (cleanName.length < 2) {
      setCustomError('أدخل اسم المنطقة أو المدينة (حرفين على الأقل).');
      return;
    }
    if (Object.keys(currentRatesMap).length >= 60) {
      setCustomError('تم الوصول للحد الأقصى لعدد المناطق (60 منطقة).');
      return;
    }
    if (Object.prototype.hasOwnProperty.call(currentRatesMap, cleanName)) {
      setCustomError('هذه المنطقة مضافة بالفعل، يمكنك تعديل سعرها مباشرة من القائمة.');
      return;
    }
    const fee = Math.min(5000, Math.max(0, Math.round(Number(newRegionFee) || 0)));
    onChangeDraft({
      ...settingsDraft,
      shippingRates: {
        ...currentRatesMap,
        [cleanName]: fee,
      },
    });
    setNewRegionName('');
  };

  const handleRemoveCustomRegion = (regionName: string) => {
    const nextRates = { ...currentRatesMap };
    delete nextRates[regionName];
    onChangeDraft({
      ...settingsDraft,
      shippingRates: nextRates,
    });
  };

  const handleApplyBaseFeeToAll = () => {
    const baseFee = Math.min(5000, Math.max(0, Math.round(Number(settingsDraft.defaultShippingFee) || 0)));
    const nextRates: Record<string, number> = {};
    regionsList.forEach((r) => {
      nextRates[r.name] = baseFee;
    });
    onChangeDraft({
      ...settingsDraft,
      shippingRates: nextRates,
    });
  };

  const handleResetDefaultRates = () => {
    const baseFee = Math.min(5000, Math.max(0, Math.round(Number(settingsDraft.defaultShippingFee) || 75)));
    const defaults = buildDefaultShippingRates(baseFee);
    // Preserve custom regions with their current fees
    const defaultNames = new Set(EGYPT_GOVERNORATES.map((g) => g.name));
    Object.entries(currentRatesMap).forEach(([k, v]) => {
      if (!defaultNames.has(k)) {
        defaults[k] = v;
      }
    });
    onChangeDraft({
      ...settingsDraft,
      shippingRates: defaults,
    });
  };

  const inputClass =
    'w-full px-3 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500';

  const minFee = regionsList.length > 0 ? Math.min(...regionsList.map((r) => r.fee)) : 0;
  const maxFee = regionsList.length > 0 ? Math.max(...regionsList.map((r) => r.fee)) : 0;

  return (
    <div className="space-y-5 pt-6 border-t border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#1D3A72] dark:text-blue-400 shrink-0" />
            <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
              4. تكاليف الشحن حسب المحافظة والمنطقة
            </h3>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            حدد سعر الشحن لكل محافظة أو أضف مناطق مخصصة (مثل: التجمع الخامس، الشيخ زايد). يتم احتسابها
            تلقائياً في صفحة إتمام الطلب ·{' '}
            <span className="font-mono-num text-[#0F172A] dark:text-zinc-200">
              {regionsList.length} منطقة ({formatEGP(minFee)} – {formatEGP(maxFee)})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleApplyBaseFeeToAll}
            className="px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            توحيد الكل ({formatEGP(settingsDraft.defaultShippingFee || 0)})
          </button>
          <button
            type="button"
            onClick={handleResetDefaultRates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
          {onQuickSave && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void onQuickSave()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1D3A72] text-white rounded-lg text-xs font-semibold hover:bg-[#142B57] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ أسعار الشحن'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Custom Region + Search Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-5 space-y-1">
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            إضافة منطقة أو مدينة مخصصة
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={60}
              value={newRegionName}
              onChange={(e) => {
                setNewRegionName(e.target.value);
                if (customError) setCustomError('');
              }}
              placeholder="مثال: التجمع الخامس، الشيخ زايد، 6 أكتوبر"
              className={`${inputClass} pr-9`}
            />
          </div>
        </div>

        <div className="lg:col-span-2 space-y-1">
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            سعر الشحن (ج.م)
          </label>
          <input
            type="number"
            min={0}
            max={5000}
            value={newRegionFee}
            onChange={(e) => setNewRegionFee(e.target.value)}
            className={`${inputClass} font-mono-num`}
          />
        </div>

        <div className="lg:col-span-2">
          <button
            type="button"
            onClick={handleAddCustomRegion}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة المنطقة</span>
          </button>
        </div>

        <div className="lg:col-span-3 space-y-1">
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block">
            بحث في المحافظات والمناطق
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={regionSearch}
              onChange={(e) => setRegionSearch(e.target.value)}
              placeholder="ابحث باسم المحافظة..."
              className={`${inputClass} pr-9`}
            />
          </div>
        </div>
      </div>

      {customError && (
        <p className="text-xs text-red-600 dark:text-red-400">{customError}</p>
      )}

      {/* Compact Multi-Column Shipping Rate Grid */}
      <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="max-h-[360px] overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {filteredRegions.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              لا توجد محافظة أو منطقة مطابقة للبحث «{regionSearch}».
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-zinc-100 dark:bg-zinc-800">
              {filteredRegions.map((region) => (
                <div
                  key={region.name}
                  className="bg-white dark:bg-zinc-900 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-[#0F172A] dark:text-zinc-100 truncate">
                        {region.name}
                      </span>
                      {region.isCustom && (
                        <span className="text-[11px] text-[#1D3A72] dark:text-blue-400 font-medium shrink-0">
                          · مخصصة
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {region.fee === 0 ? 'شحن مجاني لهذه المنطقة' : 'يُضاف تلقائياً بالطلب'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative w-24">
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        aria-label={`تكلفة الشحن لمحافظة ${region.name}`}
                        value={region.fee}
                        onChange={(e) => handleRegionFeeChange(region.name, e.target.value)}
                        className="w-full pl-8 pr-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs font-mono-num font-semibold text-right focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                      />
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400 pointer-events-none">
                        ج.م
                      </span>
                    </div>

                    {region.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomRegion(region.name)}
                        aria-label={`حذف منطقة ${region.name}`}
                        className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        ملاحظة: إدخال <span className="font-mono-num font-semibold">0</span> لأي محافظة يجعل الشحن
        مجانياً لها تلقائياً. كما يصبح الشحن مجانياً لجميع المحافظات عند تجاوز قيمة الطلب حد الشحن
        المجاني ({formatEGP(settingsDraft.freeShippingThreshold || 0)}).
      </p>
    </div>
  );
};
