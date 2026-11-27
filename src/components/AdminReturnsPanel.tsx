import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  MessageCircle,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppLink,
  createReturnRequest,
  deleteReturnRequest,
  formatArabicDate,
  saveStoreSettings,
  updateReturnRequest,
} from '../services/storeService';
import {
  ALL_EU_SIZES,
  formatEGP,
  REFUND_METHOD_LABELS,
  RETURN_REASONS,
  RETURN_STATUS_LABELS,
  RETURN_TYPE_LABELS,
  type Order,
  type RefundMethod,
  type ReturnRequest,
  type ReturnRequestType,
  type ReturnStatus,
  type StoreSettings,
} from '../types/store';

interface AdminReturnsPanelProps {
  returnsList: ReturnRequest[];
  orders: Order[];
}

export const AdminReturnsPanel: React.FC<AdminReturnsPanelProps> = ({ returnsList, orders }) => {
  const { settings, showToast } = useStore();

  // Filter & Search
  const [statusFilter, setStatusFilter] = useState<ReturnStatus | 'all'>('all');
  const [searchText, setSearchText] = useState('');

  // Return Policy Settings Panel
  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<StoreSettings>(settings);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Full inline editor state per return request
  const [editingReturnId, setEditingReturnId] = useState<string | null>(null);
  const [editType, setEditType] = useState<ReturnRequestType>('exchange');
  const [editStatus, setEditStatus] = useState<ReturnStatus>('pending');
  const [editReason, setEditReason] = useState('');
  const [editRequestedSize, setEditRequestedSize] = useState('');
  const [editRefundMethod, setEditRefundMethod] = useState<RefundMethod>('none');
  const [editRefundAccount, setEditRefundAccount] = useState('');
  const [editRefundAmount, setEditRefundAmount] = useState('0');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Restock & Delete confirmation state
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Manual Admin Return Creation Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualOrderId, setManualOrderId] = useState('');
  const [manualType, setManualType] = useState<ReturnRequestType>('exchange');
  const [manualStatus, setManualStatus] = useState<ReturnStatus>('approved');
  const [manualReason, setManualReason] = useState<string>(RETURN_REASONS[0]);
  const [manualSize, setManualSize] = useState('42');
  const [manualRefundMethod, setManualRefundMethod] = useState<RefundMethod>('vodafone_cash');
  const [manualRefundAccount, setManualRefundAccount] = useState('');
  const [manualRefundAmount, setManualRefundAmount] = useState('0');
  const [manualAdminNotes, setManualAdminNotes] = useState('');
  const [creatingManual, setCreatingManual] = useState(false);

  useEffect(() => {
    setPolicyDraft(settings);
  }, [settings]);

  const stats = useMemo(() => {
    const pending = returnsList.filter((r) => r.status === 'pending').length;
    const inProgress = returnsList.filter(
      (r) => r.status === 'approved' || r.status === 'received'
    ).length;
    const totalRefunded = returnsList
      .filter((r) => r.status === 'completed' && r.requestType === 'refund')
      .reduce((acc, r) => acc + (Number(r.refundAmount) || 0), 0);
    return {
      total: returnsList.length,
      pending,
      inProgress,
      totalRefunded,
    };
  }, [returnsList]);

  const filteredReturns = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return returnsList.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.returnNumber} ${r.orderNumber} ${r.customerName} ${r.phone} ${r.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [returnsList, statusFilter, searchText]);

  const selectedManualOrder = useMemo(
    () => orders.find((o) => o.id === manualOrderId) || null,
    [orders, manualOrderId]
  );

  const openManualModal = () => {
    const firstOrder = orders[0];
    setManualOrderId(firstOrder?.id || '');
    setManualType('exchange');
    setManualStatus('approved');
    setManualReason(RETURN_REASONS[0]);
    setManualSize(firstOrder?.items[0]?.size || '42');
    setManualRefundMethod('vodafone_cash');
    setManualRefundAccount(firstOrder?.phone || '');
    setManualRefundAmount(String(firstOrder?.total || 0));
    setManualAdminNotes('');
    setManualOpen(true);
  };

  const handleManualOrderChange = (orderId: string) => {
    setManualOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      setManualRefundAccount(ord.phone || '');
      setManualRefundAmount(String(ord.total || 0));
      setManualSize(ord.items[0]?.size || '42');
    }
  };

  const handleCreateManualReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManualOrder) {
      showToast('اختر طلباً مرتبطاً بالمرتجع أولاً', 'error');
      return;
    }
    setCreatingManual(true);
    try {
      const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
      await createReturnRequest({
        returnNumber,
        orderId: selectedManualOrder.id,
        orderNumber: selectedManualOrder.orderNumber,
        userId: selectedManualOrder.userId,
        customerName: selectedManualOrder.customerName,
        phone: selectedManualOrder.phone,
        requestType: manualType,
        reason: manualReason,
        customerNotes: 'تم تسجيل المرتجع بواسطة الإدارة',
        items: selectedManualOrder.items,
        requestedSize: manualType === 'exchange' ? manualSize : '',
        refundMethod: manualType === 'refund' ? manualRefundMethod : 'none',
        refundAccount: manualType === 'refund' ? manualRefundAccount.trim() : '',
        refundAmount: manualType === 'refund' ? Math.max(0, Number(manualRefundAmount) || 0) : 0,
        status: manualStatus,
        adminNotes: manualAdminNotes.trim(),
        stockRestored: false,
      });
      setManualOpen(false);
      showToast(`تم تسجيل المرتجع #${returnNumber} بنجاح`);
    } catch {
      showToast('تعذر تسجيل المرتجع حالياً. تأكد من تفعيل جلسة الحفظ السحابي.', 'error');
    } finally {
      setCreatingManual(false);
    }
  };

  const startEditingReturn = (ret: ReturnRequest) => {
    if (editingReturnId === ret.id) {
      setEditingReturnId(null);
      return;
    }
    setEditingReturnId(ret.id);
    setEditType(ret.requestType);
    setEditStatus(ret.status);
    setEditReason(ret.reason);
    setEditRequestedSize(ret.requestedSize || '');
    setEditRefundMethod(ret.refundMethod);
    setEditRefundAccount(ret.refundAccount || '');
    setEditRefundAmount(String(ret.refundAmount || 0));
    setEditAdminNotes(ret.adminNotes || '');
  };

  const handleQuickStatusChange = async (ret: ReturnRequest, nextStatus: ReturnStatus) => {
    try {
      await updateReturnRequest(ret.id, { status: nextStatus });
      showToast(`تم تحديث حالة المرتجع #${ret.returnNumber} إلى ${RETURN_STATUS_LABELS[nextStatus]}`);
    } catch {
      showToast('تعذر تحديث حالة المرتجع', 'error');
    }
  };

  const handleRestockReturn = async (ret: ReturnRequest) => {
    setRestockingId(ret.id);
    try {
      const nextStatus: ReturnStatus =
        ret.status === 'pending' || ret.status === 'approved' ? 'received' : ret.status;
      await updateReturnRequest(ret.id, { status: nextStatus, stockRestored: true }, ret);
      showToast(`تم استلام المرتجع #${ret.returnNumber} وإعادة الكميات إلى المخزون بنجاح`);
    } catch {
      showToast('تعذر استعادة المخزون حالياً', 'error');
    } finally {
      setRestockingId(null);
    }
  };

  const handleSaveReturnEdit = async (e: React.FormEvent, ret: ReturnRequest) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await updateReturnRequest(ret.id, {
        requestType: editType,
        status: editStatus,
        reason: editReason.trim() || ret.reason,
        requestedSize: editType === 'exchange' ? editRequestedSize : '',
        refundMethod: editType === 'refund' ? editRefundMethod : 'none',
        refundAccount: editType === 'refund' ? editRefundAccount.trim() : '',
        refundAmount: editType === 'refund' ? Math.max(0, Number(editRefundAmount) || 0) : 0,
        adminNotes: editAdminNotes.trim(),
      });
      setEditingReturnId(null);
      showToast(`تم حفظ كافة تعديلات المرتجع #${ret.returnNumber} بنجاح`);
    } catch {
      showToast('تعذر حفظ تعديلات المرتجع حالياً', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteReturn = async (ret: ReturnRequest) => {
    setDeletingId(ret.id);
    try {
      await deleteReturnRequest(ret.id);
      setConfirmDeleteId(null);
      showToast(`تم مسح سجل المرتجع #${ret.returnNumber} نهائياً`, 'info');
    } catch {
      showToast('تعذر مسح المرتجع حالياً', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveReturnPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      await saveStoreSettings(policyDraft);
      showToast('تم حفظ إعدادات وسياسة المرتجعات بنجاح');
    } catch {
      showToast('تعذر حفظ إعدادات المرتجعات. تأكد من تفعيل جلسة الحفظ السحابي.', 'error');
    } finally {
      setSavingPolicy(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Top Action Bar & Summary Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
          <span>
            إجمالي المرتجعات:{' '}
            <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
              {stats.total}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            قيد المراجعة:{' '}
            <strong className="font-mono-num text-[#1D3A72] dark:text-blue-400">
              {stats.pending}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            جاري التنفيذ:{' '}
            <strong className="font-mono-num text-amber-700 dark:text-amber-400">
              {stats.inProgress}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            إجمالي المبالغ المستردة:{' '}
            <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
              {formatEGP(stats.totalRefunded)}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPolicyOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#0F172A] dark:text-zinc-100 text-xs font-semibold rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{policyOpen ? 'إخفاء إعدادات السياسة' : 'التحكم في سياسة المرتجعات'}</span>
          </button>

          <button
            type="button"
            disabled={orders.length === 0}
            onClick={openManualModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>تسجيل مرتجع يدوياً</span>
          </button>
        </div>
      </div>

      {/* Return Policy Full Control Panel */}
      {policyOpen && (
        <form
          onSubmit={handleSaveReturnPolicy}
          className="glass-card rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                إعدادات وقواعد المرتجعات والاستبدال
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                تحكم في تفعيل النظام، أنواع المرتجعات المسموحة، المدة بالأيام، رسوم الشحن، ونص السياسة الظاهر للعملاء.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 cursor-pointer">
              <input
                type="checkbox"
                checked={policyDraft.returnsEnabled !== false}
                onChange={(e) =>
                  setPolicyDraft({ ...policyDraft, returnsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#1D3A72]"
              />
              <span className="text-xs font-semibold text-[#0F172A] dark:text-zinc-200">
                تفعيل استقبال طلبات المرتجعات
              </span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 cursor-pointer">
              <input
                type="checkbox"
                checked={policyDraft.exchangesEnabled !== false}
                onChange={(e) =>
                  setPolicyDraft({ ...policyDraft, exchangesEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#1D3A72]"
              />
              <span className="text-xs font-semibold text-[#0F172A] dark:text-zinc-200">
                السماح باستبدال المقاس / الموديل
              </span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 cursor-pointer">
              <input
                type="checkbox"
                checked={policyDraft.refundsEnabled !== false}
                onChange={(e) =>
                  setPolicyDraft({ ...policyDraft, refundsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#1D3A72]"
              />
              <span className="text-xs font-semibold text-[#0F172A] dark:text-zinc-200">
                السماح بالاسترجاع المالي
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                المدة المسموحة للاسترجاع (بالأيام)
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={policyDraft.returnWindowDays ?? 14}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    returnWindowDays: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`${inputClass} font-mono-num`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                رسوم شحن المرتجع (ج.م — 0 للمجاني)
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={policyDraft.returnShippingFee ?? 0}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    returnShippingFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`${inputClass} font-mono-num`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              نص سياسة الاسترجاع والاستبدال الظاهر للعملاء
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={policyDraft.returnPolicyText ?? ''}
              onChange={(e) =>
                setPolicyDraft({ ...policyDraft, returnPolicyText: e.target.value })
              }
              className={inputClass}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPolicy}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingPolicy ? 'جاري الحفظ...' : 'حفظ إعدادات المرتجعات'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'pending', 'approved', 'received', 'completed', 'rejected'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0F172A] dark:bg-zinc-100 border-[#0F172A] dark:border-zinc-100 text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-500'
                }`}
              >
                {st === 'all' ? 'الكل' : RETURN_STATUS_LABELS[st]}
              </button>
            )
          )}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="بحث برقم المرتجع، الطلب، الاسم أو الهاتف..."
            className="w-full pr-9 pl-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72]"
          />
        </div>
      </div>

      {/* Returns List */}
      {filteredReturns.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-2">
          <RotateCcw className="w-7 h-7 text-zinc-400 mx-auto" />
          <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
            لا توجد طلبات مرتجع في هذا التصنيف حالياً
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            ستظهر هنا طلبات الاسترجاع والاستبدال التي يقدمها العملاء من حسابهم أو التي تسجلها يدوياً.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReturns.map((ret) => {
            const isEditing = editingReturnId === ret.id;
            return (
              <div
                key={ret.id}
                className="glass-card rounded-2xl p-5 sm:p-6 space-y-4"
              >
                {/* Header Row */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                        #{ret.returnNumber}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="text-xs font-semibold text-[#1D3A72] dark:text-blue-400">
                        {RETURN_TYPE_LABELS[ret.requestType]}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                        الطلب #{ret.orderNumber}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="font-semibold text-[#0F172A] dark:text-zinc-100">
                        {ret.customerName}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="font-mono-num text-xs text-zinc-600 dark:text-zinc-400">
                        {ret.phone}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>السبب: {ret.reason}</span>
                      {ret.requestType === 'exchange' && ret.requestedSize && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-[#0F172A] dark:text-zinc-200">
                            المقاس البديل: <strong className="font-mono-num">{ret.requestedSize}</strong>
                          </span>
                        </>
                      )}
                      {ret.requestType === 'refund' && (
                        <>
                          <span>·</span>
                          <span>
                            {REFUND_METHOD_LABELS[ret.refundMethod]}
                            {ret.refundAccount ? ` (${ret.refundAccount})` : ''}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>{formatArabicDate(ret.createdAt)}</span>
                      <span>·</span>
                      <span
                        className={
                          ret.stockRestored
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }
                      >
                        {ret.stockRestored ? 'تمت استعادة المخزون' : 'المخزون لم يُستعد بعد'}
                      </span>
                    </div>

                    {ret.customerNotes && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        ملاحظة العميل: {ret.customerNotes}
                      </p>
                    )}
                    {ret.adminNotes && (
                      <p className="text-xs text-[#1D3A72] dark:text-blue-400 font-medium">
                        رد الإدارة: {ret.adminNotes}
                      </p>
                    )}
                  </div>

                  {/* Quick Control Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {ret.requestType === 'refund' && (
                      <span className="font-mono-num text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                        {formatEGP(ret.refundAmount)}
                      </span>
                    )}

                    <select
                      value={ret.status}
                      onChange={(e) =>
                        void handleQuickStatusChange(ret, e.target.value as ReturnStatus)
                      }
                      aria-label="تحديث حالة المرتجع"
                      className="bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                    >
                      {(['pending', 'approved', 'received', 'completed', 'rejected'] as ReturnStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {RETURN_STATUS_LABELS[st]}
                          </option>
                        )
                      )}
                    </select>

                    {!ret.stockRestored && ret.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={restockingId === ret.id}
                        onClick={() => void handleRestockReturn(ret)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        <span>
                          {restockingId === ret.id
                            ? 'جاري الاستعادة...'
                            : 'استلام وإعادة للمخزون'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startEditingReturn(ret)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-[#0F172A] dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isEditing ? 'إغلاق التعديل' : 'تعديل ورد الإدارة'}</span>
                    </button>

                    <a
                      href={buildWhatsAppLink(
                        ret.phone,
                        `مرحباً ${ret.customerName}، نتابع معك من ${settings.storeName} بخصوص طلب المرتجع رقم ${ret.returnNumber} (حالة الطلب الآن: ${RETURN_STATUS_LABELS[ret.status]}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-xs font-medium rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب</span>
                    </a>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteId(confirmDeleteId === ret.id ? null : ret.id)
                      }
                      aria-label={`مسح المرتجع #${ret.returnNumber}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-lg hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>مسح</span>
                    </button>
                  </div>
                </div>

                {/* Inline Delete Confirmation */}
                {confirmDeleteId === ret.id && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs">
                    <span className="font-medium text-red-800 dark:text-red-300">
                      هل تريد مسح سجل المرتجع{' '}
                      <strong className="font-mono-num">#{ret.returnNumber}</strong> بكافة بياناته نهائياً؟
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={deletingId === ret.id}
                        onClick={() => void handleDeleteReturn(ret)}
                        className="px-3.5 py-1.5 bg-red-600 text-white font-semibold rounded-md hover:bg-red-700 cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === ret.id ? 'جاري المسح...' : 'تأكيد المسح النهائي'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === ret.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-medium rounded-md cursor-pointer"
                      >
                        تراجع
                      </button>
                    </div>
                  </div>
                )}

                {/* Full Control Inline Editor */}
                {isEditing && (
                  <form
                    onSubmit={(e) => void handleSaveReturnEdit(e, ret)}
                    className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                          نوع العملية
                        </label>
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value as ReturnRequestType)}
                          className={inputClass}
                        >
                          <option value="exchange">استبدال مقاس / موديل</option>
                          <option value="refund">استرجاع واسترداد المبلغ</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                          الحالة
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as ReturnStatus)}
                          className={inputClass}
                        >
                          {(['pending', 'approved', 'received', 'completed', 'rejected'] as ReturnStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {RETURN_STATUS_LABELS[st]}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      {editType === 'exchange' ? (
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                            المقاس البديل (EU)
                          </label>
                          <select
                            value={editRequestedSize || '42'}
                            onChange={(e) => setEditRequestedSize(e.target.value)}
                            className={`${inputClass} font-mono-num`}
                          >
                            {ALL_EU_SIZES.map((sz) => (
                              <option key={sz} value={sz}>
                                مقاس {sz}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                              مبلغ الاسترداد المعتمد (ج.م)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={editRefundAmount}
                              onChange={(e) => setEditRefundAmount(e.target.value)}
                              className={`${inputClass} font-mono-num`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                              طريقة الاسترداد
                            </label>
                            <select
                              value={editRefundMethod}
                              onChange={(e) =>
                                setEditRefundMethod(e.target.value as RefundMethod)
                              }
                              className={inputClass}
                            >
                              {(['vodafone_cash', 'instapay', 'store_credit', 'cash', 'none'] as RefundMethod[]).map(
                                (m) => (
                                  <option key={m} value={m}>
                                    {REFUND_METHOD_LABELS[m]}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                          السبب
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      {editType === 'refund' && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                            حساب / رقم الاسترداد
                          </label>
                          <input
                            type="text"
                            maxLength={100}
                            dir="ltr"
                            value={editRefundAccount}
                            onChange={(e) => setEditRefundAccount(e.target.value)}
                            className={`${inputClass} text-right font-mono-num`}
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                        رد الإدارة وتوجيهات للعميل (يظهر للعميل في حسابه)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={editAdminNotes}
                        onChange={(e) => setEditAdminNotes(e.target.value)}
                        placeholder="مثال: تمت الموافقة، سيتواصل معك المندوب غداً للاستبدال / تم تحويل المبلغ برقم مرجعي..."
                        className={inputClass}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingReturnId(null)}
                        className="px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1D3A72] hover:bg-[#142B57] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Returned Items List */}
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                  {ret.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${item.size}-${idx}`}
                      className="py-2 flex items-center justify-between gap-4"
                    >
                      <span className="text-[#0F172A] dark:text-zinc-200">
                        {item.name} — مقاس{' '}
                        <strong className="font-mono-num">{item.size}</strong> · {item.color} ×{' '}
                        <strong className="font-mono-num">{item.quantity}</strong>
                      </span>
                      <span className="font-mono-num text-zinc-700 dark:text-zinc-300">
                        {formatEGP(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Return Modal */}
      {manualOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setManualOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                تسجيل طلب مرتجع يدوياً
              </h3>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                aria-label="إغلاق"
                className="text-zinc-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManualReturn} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  اختر الطلب المرتبط *
                </label>
                <select
                  required
                  value={manualOrderId}
                  onChange={(e) => handleManualOrderChange(e.target.value)}
                  className={inputClass}
                >
                  {orders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      #{ord.orderNumber} — {ord.customerName} ({formatEGP(ord.total)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    نوع العملية
                  </label>
                  <select
                    value={manualType}
                    onChange={(e) => setManualType(e.target.value as ReturnRequestType)}
                    className={inputClass}
                  >
                    <option value="exchange">استبدال مقاس / موديل</option>
                    <option value="refund">استرجاع واسترداد المبلغ</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    الحالة الأولية
                  </label>
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value as ReturnStatus)}
                    className={inputClass}
                  >
                    {(['pending', 'approved', 'received', 'completed'] as ReturnStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {RETURN_STATUS_LABELS[st]}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {manualType === 'exchange' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    المقاس البديل المطلوب (EU)
                  </label>
                  <select
                    value={manualSize}
                    onChange={(e) => setManualSize(e.target.value)}
                    className={`${inputClass} font-mono-num`}
                  >
                    {ALL_EU_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        مقاس {sz}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      مبلغ الاسترداد (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={manualRefundAmount}
                      onChange={(e) => setManualRefundAmount(e.target.value)}
                      className={`${inputClass} font-mono-num`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      طريقة الاسترداد
                    </label>
                    <select
                      value={manualRefundMethod}
                      onChange={(e) => setManualRefundMethod(e.target.value as RefundMethod)}
                      className={inputClass}
                    >
                      {(['vodafone_cash', 'instapay', 'store_credit', 'cash'] as RefundMethod[]).map(
                        (m) => (
                          <option key={m} value={m}>
                            {REFUND_METHOD_LABELS[m]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  السبب
                </label>
                <select
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  className={inputClass}
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  ملاحظة / رد الإدارة
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={manualAdminNotes}
                  onChange={(e) => setManualAdminNotes(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creatingManual || !selectedManualOrder}
                  className="px-5 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {creatingManual ? 'جاري التسجيل...' : 'حفظ المرتجع'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
