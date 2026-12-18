// src/screens/tax/BhxhModals.tsx
import React from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppButton, AppModal, StatusBadge, type BadgeTone } from '../../components/common';
import { ApprovalStatus } from '../../constants/status';
import type { TaxDeclarationSummary } from '../../services/taxService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVND } from '../../utils/format';

export interface InsuranceConfig {
  deadlineDay: number;
  remindDaysBefore: number;
  baseSalary: number;
  employeesCount: number;
  unitCode: string;
  agencyName: string;
  bankAccount: string;
  isPaid: boolean;
  paidDate: string;
  autoRemindEnabled: boolean;
  notifyEmail: boolean;
}

export interface InsuranceHistoryItem {
  id: string;
  period: string;
  amount: string;
  payDate: string;
  bankRef: string;
  status: string;
  agency: string;
}

export const DEFAULT_INSURANCE_CONFIG: InsuranceConfig = {
  deadlineDay: 20,
  remindDaysBefore: 3,
  baseSalary: 6000000,
  employeesCount: 1,
  unitCode: 'TZ0192A',
  agencyName: 'Bảo hiểm Xã hội TP. Hồ Chí Minh',
  bankAccount: '0071000998877 - Vietcombank CN TP.HCM',
  isPaid: false,
  paidDate: '',
  autoRemindEnabled: true,
  notifyEmail: true,
};

export const DEFAULT_INSURANCE_HISTORY: InsuranceHistoryItem[] = [
  {
    id: 'BH-10',
    period: 'Tháng 10/2026',
    amount: '1.920.000 đ',
    payDate: '19/10/2026 10:15',
    bankRef: 'FT2629391024',
    status: 'Cơ quan BHXH đã ghi nhận',
    agency: 'BHXH TP.HCM',
  },
  {
    id: 'BH-09',
    period: 'Tháng 09/2026',
    amount: '1.920.000 đ',
    payDate: '20/09/2026 09:30',
    bankRef: 'FT2626490192',
    status: 'Cơ quan BHXH đã ghi nhận',
    agency: 'BHXH TP.HCM',
  },
  {
    id: 'BH-08',
    period: 'Tháng 08/2026',
    amount: '1.920.000 đ',
    payDate: '18/08/2026 14:05',
    bankRef: 'FT2623110293',
    status: 'Cơ quan BHXH đã ghi nhận',
    agency: 'BHXH TP.HCM',
  },
];

export const calcInsuranceAmounts = (cfg: InsuranceConfig) => {
  const base = Math.max(0, Number(cfg.baseSalary) || 0);
  const count = Math.max(1, Number(cfg.employeesCount) || 1);
  return {
    total: Math.round(base * 0.32 * count),
    employer: Math.round(base * 0.215 * count),
    employee: Math.round(base * 0.105 * count),
  };
};

export const BhxhConfigModal: React.FC<{
  visible: boolean;
  config: InsuranceConfig;
  history: InsuranceHistoryItem[];
  onChangeConfig: (next: InsuranceConfig) => void;
  onSave: () => void;
  onOpenPayment: () => void;
  onClose: () => void;
}> = ({
  visible,
  config,
  history,
  onChangeConfig,
  onSave,
  onOpenPayment,
  onClose,
}) => {
  const { total, employer, employee } = calcInsuranceAmounts(config);

  return (
    <AppModal
      visible={visible}
      title="Nghĩa vụ Bảo hiểm (BHXH)"
      subtitle={`Mã đơn vị: ${config.unitCode} • ${config.agencyName}`}
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <AppButton
            title="Nộp / Ủy nhiệm chi"
            variant="secondary"
            onPress={() => {
              onClose();
              onOpenPayment();
            }}
            style={styles.flex}
          />
          <AppButton title="Lưu cấu hình" onPress={onSave} style={styles.flex} />
        </View>
      }
    >
      <Text style={styles.label}>Ngày hạn chót hàng tháng</Text>
      <View style={styles.chipsRow}>
        {[20, 25, 30].map((d) => {
          const active = config.deadlineDay === d;
          return (
            <TouchableOpacity
              key={d}
              onPress={() => onChangeConfig({ ...config, deadlineDay: d })}
              style={[styles.chip, styles.flex, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                Ngày {d}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>Nhắc trước hạn (ngày)</Text>
      <View style={styles.chipsRow}>
        {[3, 5, 7].map((days) => {
          const active = config.remindDaysBefore === days;
          return (
            <TouchableOpacity
              key={days}
              onPress={() => onChangeConfig({ ...config, remindDaysBefore: days })}
              style={[styles.chip, styles.flex, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                Trước {days} ngày
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.row2}>
        <View style={styles.flex}>
          <Text style={styles.label}>Lương căn cứ (đ)</Text>
          <TextInput
            value={String(config.baseSalary)}
            onChangeText={(v) =>
              onChangeConfig({ ...config, baseSalary: Number(v.replace(/[^\d]/g, '')) || 0 })
            }
            keyboardType="numeric"
            style={styles.input}
          />
        </View>
        <View style={styles.flex}>
          <Text style={styles.label}>Số lao động</Text>
          <TextInput
            value={String(config.employeesCount)}
            onChangeText={(v) =>
              onChangeConfig({
                ...config,
                employeesCount: Math.max(1, Number(v.replace(/[^\d]/g, '')) || 1),
              })
            }
            keyboardType="numeric"
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.calcBox}>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>Doanh nghiệp đóng (21.5%)</Text>
          <Text style={styles.kvVal}>{formatVND(employer)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>Người lao động đóng (10.5%)</Text>
          <Text style={styles.kvVal}>{formatVND(employee)}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={[styles.kvKey, { color: COLORS.primary, fontWeight: '800' }]}>
            Tổng nộp hàng tháng (32%)
          </Text>
          <Text style={[styles.kvVal, { color: COLORS.primary, fontWeight: '800' }]}>
            {formatVND(total)}
          </Text>
        </View>
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Bật banner nhắc hạn đóng BHXH</Text>
        <Switch
          value={config.autoRemindEnabled}
          onValueChange={(v) => onChangeConfig({ ...config, autoRemindEnabled: v })}
          trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryAccent }}
          thumbColor={COLORS.surface}
        />
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Nhận email nhắc cho Giám đốc</Text>
        <Switch
          value={config.notifyEmail}
          onValueChange={(v) => onChangeConfig({ ...config, notifyEmail: v })}
          trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryAccent }}
          thumbColor={COLORS.surface}
        />
      </View>

      <Text style={styles.sectionTitle}>Lịch sử đóng BHXH gần nhất ({history.length})</Text>
      {history.map((item) => (
        <View key={item.id} style={styles.histCard}>
          <View style={styles.kvRow}>
            <Text style={styles.histPeriod}>{item.period}</Text>
            <Text style={[styles.kvVal, { color: COLORS.primary }]}>{item.amount}</Text>
          </View>
          <Text style={styles.histMeta}>
            {item.bankRef} • {item.payDate}
          </Text>
          <Text style={[styles.histMeta, { color: COLORS.success, fontWeight: '700' }]}>
            {item.status}
          </Text>
        </View>
      ))}
    </AppModal>
  );
};

export const BhxhPaymentModal: React.FC<{
  visible: boolean;
  config: InsuranceConfig;
  companyName: string;
  taxCode: string;
  month: number;
  year: number;
  onConfirmPaid: () => void;
  onClose: () => void;
}> = ({
  visible,
  config,
  companyName,
  taxCode,
  month,
  year,
  onConfirmPaid,
  onClose,
}) => {
  const { total } = calcInsuranceAmounts(config);
  const mm = String(month).padStart(2, '0');

  return (
    <AppModal
      visible={visible}
      title="Lệnh chuyển khoản BHXH"
      subtitle="Ủy nhiệm chi Kho bạc / BHXH TP. Hồ Chí Minh"
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <AppButton title="Đóng" variant="secondary" onPress={onClose} style={styles.flex} />
          <AppButton title="Xác nhận đã nộp" onPress={onConfirmPaid} style={styles.flex} />
        </View>
      }
    >
      <View style={styles.calcBox}>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>Đơn vị nộp</Text>
          <Text style={styles.kvVal}>{companyName}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>MST - Mã đơn vị</Text>
          <Text style={styles.kvVal}>
            {taxCode} - {config.unitCode}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>Đơn vị nhận</Text>
          <Text style={styles.kvVal}>{config.agencyName}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvKey}>Tài khoản thụ hưởng</Text>
          <Text style={styles.kvVal}>{config.bankAccount}</Text>
        </View>
      </View>

      <Text style={styles.label}>Nội dung chuyển khoản chuẩn BHXH</Text>
      <View style={styles.syntaxBox}>
        <Text style={styles.syntaxText}>
          NOP BHXH {mm}/{year} - MST {taxCode} - MADV {config.unitCode}
        </Text>
      </View>

      <View style={styles.totalBanner}>
        <Text style={styles.totalLabel}>Tổng số tiền đóng</Text>
        <Text style={styles.totalVal}>{formatVND(total)}</Text>
      </View>

      <Text style={styles.histMeta}>
        Hệ thống sẽ tự động cập nhật trạng thái hoàn tất đóng BHXH kỳ {mm}/{year} sau khi xác nhận.
      </Text>
    </AppModal>
  );
};

export const VatHistoryModal: React.FC<{
  visible: boolean;
  drafts: TaxDeclarationSummary[];
  onSelectDraft: (id: number) => void;
  onClose: () => void;
}> = ({ visible, drafts, onSelectDraft, onClose }) => (
  <AppModal
    visible={visible}
    title="Lịch sử tờ khai thuế GTGT"
    subtitle={`${drafts.length} hồ sơ tờ khai 01/GTGT đã lập`}
    onClose={onClose}
    footer={<AppButton title="Đóng" variant="secondary" onPress={onClose} fullWidth />}
  >
    {drafts.length === 0 ? (
      <Text style={styles.histMeta}>Chưa có tờ khai nào được lập trong năm.</Text>
    ) : (
      drafts.map((d) => {
        const tone: BadgeTone =
          d.status === ApprovalStatus.APPROVED
            ? 'success'
            : d.status === ApprovalStatus.REJECTED
              ? 'danger'
              : 'warning';
        const label =
          d.status === ApprovalStatus.APPROVED
            ? 'Đã duyệt'
            : d.status === ApprovalStatus.REJECTED
              ? 'Từ chối'
              : 'Chờ duyệt';

        return (
          <TouchableOpacity
            key={d.id}
            activeOpacity={0.8}
            onPress={() => {
              onClose();
              onSelectDraft(d.id);
            }}
            style={styles.histCard}
          >
            <View style={styles.kvRow}>
              <Text style={styles.histPeriod}>
                TK-{String(d.id).padStart(4, '0')} • {d.periodName}
              </Text>
              <StatusBadge label={label} tone={tone} />
            </View>
            <Text style={styles.histMeta} numberOfLines={1}>
              {d.title}
            </Text>
            <Text style={[styles.histMeta, { color: COLORS.primary, fontWeight: '700' }]}>
              Phải nộp [40]: {formatVND(d.item40_taxPayable)} • Khấu trừ [43]:{' '}
              {formatVND(d.item43_taxCarriedForward)}
            </Text>
          </TouchableOpacity>
        );
      })
    )}
  </AppModal>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerRow: { flexDirection: 'row', gap: SPACING.sm },
  row2: { flexDirection: 'row', gap: SPACING.sm },
  label: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  input: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  calcBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 8,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kvKey: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, flexShrink: 1 },
  kvVal: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'right', flexShrink: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 8,
  },
  switchLabel: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '600', color: COLORS.textPrimary },
  sectionTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  histCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: 4,
  },
  histPeriod: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary },
  histMeta: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  syntaxBox: {
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  syntaxText: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.warning },
  totalBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  totalVal: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
});
