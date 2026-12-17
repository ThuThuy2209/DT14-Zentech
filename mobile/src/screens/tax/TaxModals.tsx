// src/screens/tax/TaxModals.tsx
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppButton, AppModal, StatusBadge, type BadgeTone } from '../../components/common';
import { ApprovalStatus } from '../../constants/status';
import {
  createLegalObligation,
  updateLegalObligationPeriod,
  type LegalObligationPeriodData,
  type LegalObligationTypeItem,
  type UpdateObligationPeriodPayload,
} from '../../services/legalService';
import {
  approveTaxDeclaration,
  type TaxDeclarationDetail,
} from '../../services/taxService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getCurrentQuarter, getTodayIso } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const FREQ_OPTIONS = [
  { value: 'QUARTERLY', label: 'Hàng quý' },
  { value: 'MONTHLY', label: 'Hàng tháng' },
  { value: 'ANNUAL', label: 'Hàng năm' },
  { value: 'ONE_TIME', label: 'Một lần' },
];

const PERIOD_STATUS_OPTIONS: {
  value: NonNullable<UpdateObligationPeriodPayload['status']>;
  label: string;
}[] = [
  { value: 'PENDING', label: 'Chưa làm' },
  { value: 'IN_PROGRESS', label: 'Đang làm' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
  { value: 'NOT_APPLICABLE', label: 'Không áp dụng' },
];

export const LegalCreateModal: React.FC<{
  visible: boolean;
  types: LegalObligationTypeItem[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ visible, types, onClose, onCreated }) => {
  const [name, setName] = useState<string>('');
  const [typeId, setTypeId] = useState<number | undefined>(undefined);
  const [freq, setFreq] = useState<string>('QUARTERLY');
  const [legalBasis, setLegalBasis] = useState<string>('');
  const [periodName, setPeriodName] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(getTodayIso());
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!visible) return;
    const now = new Date();
    setName('');
    const firstId = types[0]?.id ? Number(types[0].id) : undefined;
    setTypeId(firstId && !Number.isNaN(firstId) ? firstId : undefined);
    setFreq('QUARTERLY');
    setLegalBasis('');
    setPeriodName(`Quý ${getCurrentQuarter(now)}/${now.getFullYear()}`);
    setDueDate(getTodayIso(now));
    setNote('');
  }, [visible, types]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Thiếu tên nghĩa vụ', 'Vui lòng nhập tên nghĩa vụ pháp lý.');
      return;
    }
    if (dueDate.trim() && !ISO_DATE_RE.test(dueDate.trim())) {
      Alert.alert('Sai định dạng ngày', 'Hạn hoàn thành phải theo dạng YYYY-MM-DD.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await createLegalObligation({
        obligationName: name.trim(),
        obligationTypeId: typeId,
        frequencyType: freq,
        legalBasis: legalBasis.trim() || undefined,
        periodName: periodName.trim() || undefined,
        dueDate: dueDate.trim() || undefined,
        note: note.trim() || undefined,
      });
      if (res.success) {
        Alert.alert('Thành công', 'Đã thêm nghĩa vụ pháp lý mới!');
        onClose();
        onCreated();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tạo nghĩa vụ pháp lý.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppModal
      visible={visible}
      title="Thêm nghĩa vụ pháp lý"
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
          <AppButton
            title="Lưu nghĩa vụ"
            isLoading={isSaving}
            onPress={() => void handleSave()}
            style={styles.flex}
          />
        </View>
      }
    >
      <Text style={styles.label}>Tên nghĩa vụ *</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="VD: Nộp tờ khai thuế GTGT Quý 4"
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />

      {types.length > 0 && (
        <>
          <Text style={styles.label}>Loại nghĩa vụ</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {types.map((t) => {
              const numId = Number(t.id);
              const active = typeId === numId;
              return (
                <TouchableOpacity
                  key={String(t.id)}
                  onPress={() => setTypeId(!Number.isNaN(numId) ? numId : undefined)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.typeName}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      <Text style={styles.label}>Tần suất</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FREQ_OPTIONS.map((f) => {
          const active = freq === f.value;
          return (
            <TouchableOpacity
              key={f.value}
              onPress={() => setFreq(f.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Tên kỳ đầu tiên</Text>
      <TextInput value={periodName} onChangeText={setPeriodName} style={styles.input} />

      <Text style={styles.label}>Hạn hoàn thành (YYYY-MM-DD)</Text>
      <TextInput value={dueDate} onChangeText={setDueDate} style={styles.input} />

      <Text style={styles.label}>Căn cứ pháp lý</Text>
      <TextInput
        value={legalBasis}
        onChangeText={setLegalBasis}
        placeholder="VD: Luật Thuế GTGT, Thông tư 80/2021/TT-BTC"
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />

      <Text style={styles.label}>Ghi chú</Text>
      <TextInput value={note} onChangeText={setNote} style={styles.input} />
    </AppModal>
  );
};

export const PeriodUpdateModal: React.FC<{
  target: LegalObligationPeriodData | null;
  onClose: () => void;
  onUpdated: () => void;
}> = ({ target, onClose, onUpdated }) => {
  const [status, setStatus] =
    useState<NonNullable<UpdateObligationPeriodPayload['status']>>('IN_PROGRESS');
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!target) return;
    const mapped =
      target.status === 'COMPLETED' ||
      target.status === 'IN_PROGRESS' ||
      target.status === 'NOT_APPLICABLE' ||
      target.status === 'PENDING'
        ? target.status
        : 'PENDING';
    setStatus(mapped);
    setNote(target.note || '');
  }, [target]);

  const handleSave = async () => {
    if (!target) return;
    setIsSaving(true);
    try {
      const res = await updateLegalObligationPeriod(target.id, {
        status,
        note: note.trim() || undefined,
      });
      if (res.success) {
        Alert.alert('Thành công', 'Đã cập nhật trạng thái kỳ nghĩa vụ pháp lý.');
        onClose();
        onUpdated();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật kỳ nghĩa vụ.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppModal
      visible={Boolean(target)}
      title="Cập nhật kỳ nghĩa vụ"
      subtitle={target ? `${target.obligation.obligationName} • ${target.periodName}` : undefined}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
          <AppButton
            title="Lưu thay đổi"
            isLoading={isSaving}
            onPress={() => void handleSave()}
            style={styles.flex}
          />
        </View>
      }
    >
      <Text style={styles.label}>Trạng thái thực hiện</Text>
      <View style={styles.statusGrid}>
        {PERIOD_STATUS_OPTIONS.map((opt) => {
          const active = status === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setStatus(opt.value)}
              style={[styles.statusOpt, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>Ghi chú tiến độ</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        placeholder="Nhập ghi chú hồ sơ, ngày nộp hoặc lý do..."
        placeholderTextColor={COLORS.textMuted}
        style={[styles.input, { minHeight: 82 }]}
      />
    </AppModal>
  );
};

export const VatDraftDetailModal: React.FC<{
  draft: TaxDeclarationDetail | null;
  onClose: () => void;
  onApproved: () => void;
}> = ({ draft, onClose, onApproved }) => {
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [showRejectBox, setShowRejectBox] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  useEffect(() => {
    setRejectionReason('');
    setShowRejectBox(false);
  }, [draft?.id]);

  const handleDecision = async (status: 'APPROVED' | 'REJECTED') => {
    if (!draft) return;
    if (status === 'REJECTED' && !rejectionReason.trim()) {
      Alert.alert('Thiếu lý do', 'Vui lòng nhập lý do từ chối tờ khai.');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await approveTaxDeclaration(draft.id, {
        status,
        rejectionReason: status === 'REJECTED' ? rejectionReason.trim() : undefined,
      });
      if (res.success) {
        Alert.alert(
          'Thành công',
          status === 'APPROVED' ? 'Đã phê duyệt tờ khai thuế GTGT!' : 'Đã từ chối bản nháp.'
        );
        onClose();
        onApproved();
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể xử lý tờ khai.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleShare = async () => {
    if (!draft) return;
    const ind = draft.calculation.indicators;
    const msg = [
      `${draft.title}`,
      `Kỳ: ${draft.calculation.periodName}`,
      `Đơn vị: ${draft.calculation.company.name} (MST: ${draft.calculation.company.taxCode})`,
      `[22] GTGT kỳ trước chuyển sang: ${formatVND(ind.item22_previousVatDeduction)}`,
      `[25] GTGT đầu vào khấu trừ: ${formatVND(ind.item25_deductibleInputTax)}`,
      `[34] Doanh thu bán ra: ${formatVND(ind.item34_totalRevenue)}`,
      `[35] Thuế GTGT bán ra: ${formatVND(ind.item35_totalOutputTax)}`,
      `[40] Thuế GTGT còn phải nộp: ${formatVND(ind.item40_taxPayable)}`,
      `[43] Thuế GTGT chuyển kỳ sau: ${formatVND(ind.item43_taxCarriedForward)}`,
    ].join('\n');
    await Share.share({ message: msg, title: draft.title });
  };

  const statusTone: BadgeTone =
    draft?.status === ApprovalStatus.APPROVED
      ? 'success'
      : draft?.status === ApprovalStatus.REJECTED
        ? 'danger'
        : 'warning';
  const statusLabel =
    draft?.status === ApprovalStatus.APPROVED
      ? 'Đã duyệt'
      : draft?.status === ApprovalStatus.REJECTED
        ? 'Từ chối'
        : 'Chờ duyệt';

  const ind = draft?.calculation.indicators;

  return (
    <AppModal
      visible={Boolean(draft)}
      title={draft ? `Tờ khai #${draft.id}` : 'Chi tiết tờ khai'}
      subtitle={draft?.calculation.periodName}
      onClose={onClose}
      footer={
        <View style={styles.footerWrap}>
          <View style={styles.footer}>
            <AppButton
              title="Chia sẻ tóm tắt"
              variant="secondary"
              onPress={() => void handleShare()}
              style={styles.flex}
            />
            <AppButton title="Đóng" variant="secondary" onPress={onClose} style={styles.flex} />
          </View>
          {draft?.status === ApprovalStatus.PENDING && (
            <View style={styles.footer}>
              {!showRejectBox ? (
                <AppButton
                  title="Từ chối"
                  variant="danger"
                  disabled={isProcessing}
                  onPress={() => setShowRejectBox(true)}
                  style={styles.flex}
                />
              ) : (
                <AppButton
                  title="Xác nhận từ chối"
                  variant="danger"
                  isLoading={isProcessing}
                  onPress={() => void handleDecision('REJECTED')}
                  style={styles.flex}
                />
              )}
              <AppButton
                title="Phê duyệt"
                isLoading={isProcessing}
                onPress={() => void handleDecision('APPROVED')}
                style={styles.flex}
              />
            </View>
          )}
        </View>
      }
    >
      {draft && ind && (
        <View style={styles.detailWrap}>
          <View style={styles.rowBetween}>
            <Text style={styles.boldText}>{draft.calculation.company.name}</Text>
            <StatusBadge label={statusLabel} tone={statusTone} />
          </View>
          <Text style={styles.metaText}>
            MST: {draft.calculation.company.taxCode} • Từ {formatVnDate(draft.calculation.startDate)}{' '}
            đến {formatVnDate(draft.calculation.endDate)}
          </Text>

          <View style={styles.summaryBox}>
            <SummaryRow label="[22] Khấu trừ kỳ trước" value={formatVND(ind.item22_previousVatDeduction)} />
            <SummaryRow label="[25] Đầu vào khấu trừ" value={formatVND(ind.item25_deductibleInputTax)} />
            <SummaryRow label="[34] Doanh thu bán ra" value={formatVND(ind.item34_totalRevenue)} />
            <SummaryRow label="[35] Thuế GTGT bán ra" value={formatVND(ind.item35_totalOutputTax)} />
            <SummaryRow label="[40] Phải nộp kỳ này" value={formatVND(ind.item40_taxPayable)} highlight />
            <SummaryRow
              label="[43] Chuyển kỳ sau"
              value={formatVND(ind.item43_taxCarriedForward)}
              highlight
            />
          </View>

          {draft.rejectionReason && (
            <Text style={styles.rejectNote}>Lý do từ chối: {draft.rejectionReason}</Text>
          )}

          {showRejectBox && draft.status === ApprovalStatus.PENDING && (
            <>
              <Text style={styles.label}>Lý do từ chối *</Text>
              <TextInput
                value={rejectionReason}
                onChangeText={setRejectionReason}
                placeholder="Nhập lý do từ chối để kế toán chỉnh sửa..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                style={[styles.input, { minHeight: 72 }]}
              />
            </>
          )}
        </View>
      )}
    </AppModal>
  );
};

const SummaryRow: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight = false,
}) => (
  <View style={styles.rowBetween}>
    <Text style={[styles.metaText, highlight && { color: COLORS.textPrimary, fontWeight: '700' }]}>
      {label}
    </Text>
    <Text style={[styles.boldText, highlight && { color: COLORS.primary }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerWrap: { gap: SPACING.sm },
  footer: { flexDirection: 'row', gap: SPACING.sm },
  label: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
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
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusOpt: {
    width: '48%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  detailWrap: { gap: SPACING.sm },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  boldText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary, flexShrink: 1 },
  metaText: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  summaryBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 8,
  },
  rejectNote: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.danger,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    fontWeight: '600',
  },
});
