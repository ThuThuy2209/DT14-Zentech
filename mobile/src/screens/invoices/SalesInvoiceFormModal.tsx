// src/screens/invoices/SalesInvoiceFormModal.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppButton, AppModal } from '../../components/common';
import type { ContractItem, CustomerItem } from '../../services/businessService';
import {
  createSalesInvoice,
  updateSalesInvoice,
  type SalesInvoiceItem,
  type SaveSalesInvoicePayload,
} from '../../services/invoiceService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getTodayIso } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface Props {
  visible: boolean;
  editing: SalesInvoiceItem | null;
  customers: CustomerItem[];
  contracts: ContractItem[];
  onClose: () => void;
  onSaved: () => void;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const addDaysIso = (days: number): string => {
  const target = new Date();
  target.setDate(target.getDate() + days);
  return getTodayIso(target);
};

export const SalesInvoiceFormModal: React.FC<Props> = ({
  visible,
  editing,
  customers,
  contracts,
  onClose,
  onSaved,
}) => {
  const [customerId, setCustomerId] = useState<number>(0);
  const [contractId, setContractId] = useState<number | undefined>(undefined);
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [invoiceDate, setInvoiceDate] = useState<string>(getTodayIso());
  const [dueDate, setDueDate] = useState<string>(addDaysIso(30));
  const [subtotal, setSubtotal] = useState<string>('');
  const [taxAmount, setTaxAmount] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!visible) return;
    if (editing) {
      setCustomerId(editing.customerId || editing.customer?.id || 0);
      setContractId(editing.contract?.id);
      setInvoiceNumber(editing.invoiceNumber || '');
      setInvoiceDate(editing.invoiceDate ? editing.invoiceDate.slice(0, 10) : getTodayIso());
      setDueDate(editing.dueDate ? editing.dueDate.slice(0, 10) : addDaysIso(30));
      setSubtotal(String(Math.round(Number(editing.subtotal) || 0)));
      setTaxAmount(String(Math.round(Number(editing.taxAmount) || 0)));
    } else {
      const firstId = customers[0]?.id ?? 0;
      setCustomerId(firstId);
      setContractId(undefined);
      setInvoiceNumber('');
      setInvoiceDate(getTodayIso());
      setDueDate(addDaysIso(30));
      setSubtotal('');
      setTaxAmount('0');
    }
  }, [visible, editing, customers]);

  const customerContracts = useMemo(
    () => contracts.filter((c) => Number(c.customerId) === Number(customerId)),
    [contracts, customerId]
  );

  const numericSub = Number(subtotal.replace(/[^\d]/g, '')) || 0;
  const numericTax = Number(taxAmount.replace(/[^\d]/g, '')) || 0;
  const numericTotal = numericSub + numericTax;

  const handleSubtotalChange = (val: string) => {
    const clean = val.replace(/[^\d]/g, '');
    setSubtotal(clean);
    const num = Number(clean) || 0;
    setTaxAmount(String(Math.round(num * 0.1)));
  };

  const handleSave = async () => {
    if (!customerId) {
      Alert.alert('Thiếu khách hàng', 'Vui lòng chọn khách hàng cho hóa đơn bán ra.');
      return;
    }
    if (numericSub <= 0) {
      Alert.alert('Thiếu số tiền', 'Tiền trước thuế phải lớn hơn 0.');
      return;
    }
    if (invoiceDate.trim() && !ISO_DATE_RE.test(invoiceDate.trim())) {
      Alert.alert('Sai định dạng ngày', 'Ngày lập phải theo dạng YYYY-MM-DD.');
      return;
    }
    if (dueDate.trim() && !ISO_DATE_RE.test(dueDate.trim())) {
      Alert.alert('Sai định dạng ngày', 'Hạn thanh toán phải theo dạng YYYY-MM-DD.');
      return;
    }

    const payload: SaveSalesInvoicePayload = {
      customerId,
      contractId: contractId || undefined,
      invoiceNumber: invoiceNumber.trim() || undefined,
      invoiceDate: invoiceDate.trim() || undefined,
      dueDate: dueDate.trim() || undefined,
      subtotal: numericSub,
      taxAmount: numericTax,
      totalAmount: numericTotal,
    };

    setIsSaving(true);
    try {
      const res = editing
        ? await updateSalesInvoice(editing.id, payload)
        : await createSalesInvoice(payload);
      if (res.success) {
        Alert.alert(
          'Thành công',
          editing ? 'Đã cập nhật hóa đơn bán ra.' : 'Đã tạo bản nháp hóa đơn bán ra.'
        );
        onClose();
        onSaved();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu hóa đơn bán ra.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppModal
      visible={visible}
      title={editing ? `Sửa ${editing.invoiceNumber}` : 'Tạo hóa đơn bán ra'}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
          <AppButton
            title={editing ? 'Cập nhật' : 'Lưu nháp'}
            isLoading={isSaving}
            onPress={() => void handleSave()}
            style={styles.flex}
          />
        </View>
      }
    >
      <Text style={styles.label}>Khách hàng *</Text>
      {customers.length === 0 ? (
        <Text style={styles.hint}>Chưa có khách hàng nào. Hãy tạo khách hàng trước.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {customers.map((c) => {
            const active = c.id === customerId;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  setCustomerId(c.id);
                  setContractId(undefined);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
                  {c.customerName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {customerContracts.length > 0 && (
        <>
          <Text style={styles.label}>Hợp đồng liên kết (tuỳ chọn)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <TouchableOpacity
              onPress={() => setContractId(undefined)}
              style={[styles.chip, !contractId && styles.chipActive]}
            >
              <Text style={[styles.chipText, !contractId && styles.chipTextActive]}>
                Không gắn HĐ
              </Text>
            </TouchableOpacity>
            {customerContracts.map((ct) => {
              const active = ct.id === contractId;
              return (
                <TouchableOpacity
                  key={ct.id}
                  onPress={() => setContractId(ct.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {ct.contractCode}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      <Text style={styles.label}>Số hóa đơn (bỏ trống để tự sinh mã)</Text>
      <TextInput
        value={invoiceNumber}
        onChangeText={setInvoiceNumber}
        placeholder="VD: HD-BAN-2026-010"
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />

      <View style={styles.row2}>
        <View style={styles.flex}>
          <Text style={styles.label}>Ngày lập (YYYY-MM-DD)</Text>
          <TextInput value={invoiceDate} onChangeText={setInvoiceDate} style={styles.input} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.label}>Hạn thu (YYYY-MM-DD)</Text>
          <TextInput value={dueDate} onChangeText={setDueDate} style={styles.input} />
        </View>
      </View>

      <Text style={styles.label}>Tiền trước thuế (đ) *</Text>
      <TextInput
        value={subtotal}
        onChangeText={handleSubtotalChange}
        keyboardType="numeric"
        placeholder="Ví dụ: 10000000"
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />

      <Text style={styles.label}>Thuế GTGT 10% (đ)</Text>
      <TextInput
        value={taxAmount}
        onChangeText={(v) => setTaxAmount(v.replace(/[^\d]/g, ''))}
        keyboardType="numeric"
        style={styles.input}
      />

      <View style={styles.totalBox}>
        <Text style={styles.totalLabel}>Tổng cộng thanh toán</Text>
        <Text style={styles.totalVal}>{formatVND(numericTotal)}</Text>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: SPACING.sm },
  row2: { flexDirection: 'row', gap: SPACING.sm },
  label: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  hint: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontStyle: 'italic' },
  input: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  chips: { gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    maxWidth: 190,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  totalBox: {
    marginTop: 6,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  totalVal: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
});
