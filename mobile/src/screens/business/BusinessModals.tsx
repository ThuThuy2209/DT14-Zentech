// src/screens/business/BusinessModals.tsx
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppButton, AppModal, SkeletonBox, StatusBadge } from '../../components/common';
import type {
  AcceptanceRecordItem,
  AcceptanceResultType,
  CatalogServiceItem,
  ContractItem,
  ContractSigner,
  ContractTemplateItem,
  CustomerItem,
  QuotationItem,
  QuoteHistoryEntry,
  SigningStatusResponse,
} from '../../services/businessService';
import {
  buildDefaultPaymentTerms,
  PAYMENT_MODE_OPTIONS,
  sumPaymentTermPercentages,
  type ApiPaymentTerm,
  type PaymentScheduleMode,
} from '../../utils/paymentSchedule';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, formatVnDateTime } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

const MobilePaymentTermsEditor: React.FC<{
  terms: ApiPaymentTerm[];
  totalAmount: number;
  onChange: (next: ApiPaymentTerm[]) => void;
}> = ({ terms, totalAmount, onChange }) => {
  const mode: PaymentScheduleMode =
    terms.length === 2 ? 2 : terms.length >= 3 ? 3 : 1;
  const pctSum = sumPaymentTermPercentages(terms);
  const sumValid = Math.abs(pctSum - 100) <= 0.01;

  const updateRow = (idx: number, patch: Partial<ApiPaymentTerm>) => {
    onChange(terms.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  return (
    <View style={styles.payBox}>
      <View style={styles.payHead}>
        <Text style={styles.label}>Đợt thanh toán</Text>
        <Text style={[styles.paySum, !sumValid && { color: COLORS.danger }]}>
          Tổng: {pctSum}%
        </Text>
      </View>

      <View style={styles.chipsRow}>
        {PAYMENT_MODE_OPTIONS.map((opt) => {
          const active = mode === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onChange(buildDefaultPaymentTerms(opt.value))}
              style={[styles.chip, styles.flex, active && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  { textAlign: 'center' },
                  active && styles.chipTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {terms.map((term, idx) => {
        const estAmount = Math.round(((totalAmount || 0) * (Number(term.percentage) || 0)) / 100);
        return (
          <View key={term.installment} style={styles.payRowCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.boxTitle}>
                {terms.length === 1 ? 'Thanh toán 1 lần' : `Đợt ${idx + 1}`}
              </Text>
              <Text style={styles.boxRowRight}>{formatVND(estAmount)}</Text>
            </View>
            <View style={styles.row2}>
              <View style={{ width: 84 }}>
                <Text style={styles.payFieldLabel}>Tỷ lệ (%)</Text>
                <TextInput
                  value={String(term.percentage ?? '')}
                  onChangeText={(v) =>
                    updateRow(idx, {
                      percentage: Math.max(0, Math.min(100, Number(v.replace(/[^\d.]/g, '')) || 0)),
                    })
                  }
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.payFieldLabel}>Hạn thanh toán (YYYY-MM-DD)</Text>
                <TextInput
                  value={term.dueDate || ''}
                  onChangeText={(v) => updateRow(idx, { dueDate: v })}
                  placeholder="Tự tính nếu trống"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>
            <Text style={styles.payFieldLabel}>Điều kiện / mô tả</Text>
            <TextInput
              value={term.description || ''}
              onChangeText={(v) => updateRow(idx, { description: v })}
              placeholder="Điều kiện thanh toán..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        );
      })}

      {!sumValid && (
        <Text style={styles.payWarn}>Tổng tỷ lệ các đợt phải đúng bằng 100%.</Text>
      )}
    </View>
  );
};

const MobilePaymentTermsList: React.FC<{
  terms?: ApiPaymentTerm[] | null;
  totalAmount?: number;
}> = ({ terms, totalAmount = 0 }) => {
  if (!Array.isArray(terms) || terms.length === 0) return null;
  return (
    <View style={styles.boxList}>
      <Text style={styles.boxTitle}>
        Đợt &amp; hạn thanh toán (
        {terms.length === 1 ? 'Thanh toán 1 lần' : `${terms.length} đợt`})
      </Text>
      {terms.map((t, idx) => {
        const amt =
          t.amount != null
            ? Number(t.amount)
            : Math.round((totalAmount * (Number(t.percentage) || 0)) / 100);
        return (
          <View key={t.installment ?? idx} style={styles.histItem}>
            <View style={styles.boxRow}>
              <Text style={styles.boxRowLeft}>
                {terms.length === 1
                  ? 'Thanh toán toàn bộ (1 lần)'
                  : `Đợt ${t.installment || idx + 1}`}{' '}
                ({t.percentage}%)
              </Text>
              <Text style={styles.boxRowRight}>{formatVND(amt)}</Text>
            </View>
            {Boolean(t.description) && (
              <Text style={styles.metaText}>{t.description}</Text>
            )}
            {Boolean(t.dueDate) && (
              <Text style={styles.histTime}>Hạn: {formatVnDate(t.dueDate!)}</Text>
            )}
          </View>
        );
      })}
    </View>
  );
};

export const BusinessCustomerModal: React.FC<{
  visible: boolean;
  isEditing: boolean;
  isSaving: boolean;
  name: string;
  taxCode: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  onChangeName: (v: string) => void;
  onChangeTax: (v: string) => void;
  onChangeContact: (v: string) => void;
  onChangePhone: (v: string) => void;
  onChangeEmail: (v: string) => void;
  onChangeAddress: (v: string) => void;
  onClose: () => void;
  onSave: () => void;
}> = ({
  visible,
  isEditing,
  isSaving,
  name,
  taxCode,
  contactPerson,
  phone,
  email,
  address,
  onChangeName,
  onChangeTax,
  onChangeContact,
  onChangePhone,
  onChangeEmail,
  onChangeAddress,
  onClose,
  onSave,
}) => (
  <AppModal
    visible={visible}
    title={isEditing ? 'Sửa thông tin khách hàng' : 'Thêm khách hàng'}
    onClose={onClose}
    footer={
      <View style={styles.footerRow}>
        <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
        <AppButton title="Lưu" isLoading={isSaving} onPress={onSave} style={styles.flex} />
      </View>
    }
  >
    <Text style={styles.label}>Tên công ty / Khách hàng *</Text>
    <TextInput
      value={name}
      onChangeText={onChangeName}
      placeholder="Ví dụ: Công ty TNHH ABC"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
    <Text style={styles.label}>Mã số thuế</Text>
    <TextInput
      value={taxCode}
      onChangeText={onChangeTax}
      placeholder="031xxxxxxx"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
    <Text style={styles.label}>Người liên hệ</Text>
    <TextInput
      value={contactPerson}
      onChangeText={onChangeContact}
      placeholder="Họ và tên"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
    <Text style={styles.label}>Số điện thoại</Text>
    <TextInput
      value={phone}
      onChangeText={onChangePhone}
      keyboardType="phone-pad"
      placeholder="09xxxxxxxx"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
    <Text style={styles.label}>Email</Text>
    <TextInput
      value={email}
      onChangeText={onChangeEmail}
      keyboardType="email-address"
      autoCapitalize="none"
      placeholder="contact@congty.vn"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
    <Text style={styles.label}>Địa chỉ</Text>
    <TextInput
      value={address}
      onChangeText={onChangeAddress}
      placeholder="Số nhà, đường, quận/huyện..."
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
  </AppModal>
);

export const QuoteCreateModal: React.FC<{
  visible: boolean;
  isSaving: boolean;
  customers: CustomerItem[];
  services: CatalogServiceItem[];
  customerId: number | null;
  serviceId: number | null;
  quantity: string;
  validUntil: string;
  note: string;
  paymentTerms: ApiPaymentTerm[];
  onSelectCustomer: (id: number) => void;
  onSelectService: (id: number) => void;
  onChangeQuantity: (v: string) => void;
  onChangeValidUntil: (v: string) => void;
  onChangeNote: (v: string) => void;
  onChangePaymentTerms: (next: ApiPaymentTerm[]) => void;
  onClose: () => void;
  onSubmit: () => void;
}> = ({
  visible,
  isSaving,
  customers,
  services,
  customerId,
  serviceId,
  quantity,
  validUntil,
  note,
  paymentTerms,
  onSelectCustomer,
  onSelectService,
  onChangeQuantity,
  onChangeValidUntil,
  onChangeNote,
  onChangePaymentTerms,
  onClose,
  onSubmit,
}) => {
  const chosenService = services.find((s) => s.id === serviceId);
  const qty = Math.max(1, Number(quantity) || 1);
  const estSubtotal = (Number(chosenService?.unitPrice) || 0) * qty;

  return (
    <AppModal
      visible={visible}
      title="Tạo báo giá mới"
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
          <AppButton title="Tạo báo giá" isLoading={isSaving} onPress={onSubmit} style={styles.flex} />
        </View>
      }
    >
      <Text style={styles.label}>Khách hàng *</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {customers.map((c) => {
          const active = customerId === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              onPress={() => onSelectCustomer(c.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.customerName}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Dịch vụ / Hạng mục *</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {services
          .filter((s) => s.status === 'ACTIVE')
          .map((s) => {
            const active = serviceId === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => onSelectService(s.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {s.serviceName} ({formatVND(s.unitPrice)})
                </Text>
              </TouchableOpacity>
            );
          })}
      </ScrollView>

      <View style={styles.row2}>
        <View style={styles.flex}>
          <Text style={styles.label}>Số lượng *</Text>
          <TextInput
            value={quantity}
            onChangeText={onChangeQuantity}
            keyboardType="numeric"
            style={styles.input}
          />
        </View>
        <View style={styles.flex}>
          <Text style={styles.label}>Hạn hiệu lực (YYYY-MM-DD)</Text>
          <TextInput
            value={validUntil}
            onChangeText={onChangeValidUntil}
            placeholder="2026-12-31"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>
      </View>

      {chosenService && (
        <View style={styles.summaryStrip}>
          <Text style={styles.summaryLabel}>Tạm tính trước thuế:</Text>
          <Text style={styles.summaryVal}>{formatVND(estSubtotal)}</Text>
        </View>
      )}

      <MobilePaymentTermsEditor
        terms={paymentTerms}
        totalAmount={estSubtotal}
        onChange={onChangePaymentTerms}
      />

      <Text style={styles.label}>Ghi chú</Text>
      <TextInput
        value={note}
        onChangeText={onChangeNote}
        placeholder="Điều khoản triển khai, bảo hành..."
        placeholderTextColor={COLORS.textMuted}
        style={styles.input}
      />
    </AppModal>
  );
};

export const QuoteDetailModal: React.FC<{
  quote: QuotationItem | null;
  history: QuoteHistoryEntry[];
  isLoading: boolean;
  processing: boolean;
  onClose: () => void;
  onUpdateStatus: (status: 'SENT' | 'ACCEPTED' | 'REJECTED') => void;
  onDelete: () => void;
}> = ({ quote, history, isLoading, processing, onClose, onUpdateStatus, onDelete }) => (
  <AppModal
    visible={Boolean(quote)}
    title={quote ? `Báo giá ${quote.quotationCode}` : 'Chi tiết báo giá'}
    subtitle={quote?.customer?.customerName || undefined}
    onClose={onClose}
    footer={
      <AppButton title="Đóng" variant="secondary" fullWidth onPress={onClose} />
    }
  >
    {isLoading && !quote?.items ? (
      <SkeletonBox height={100} />
    ) : quote ? (
      <View style={styles.stack}>
        <View style={styles.summaryStrip}>
          <Text style={styles.summaryLabel}>Tổng thanh toán:</Text>
          <Text style={styles.summaryVal}>{formatVND(quote.totalAmount)}</Text>
        </View>
        <Text style={styles.metaText}>
          Hiệu lực: {formatVnDate(quote.validUntil || quote.createdAt)} • Trạng thái: {quote.status}
        </Text>

        {Boolean(quote.note) && <Text style={styles.noteBox}>Ghi chú: {quote.note}</Text>}

        {quote.items && quote.items.length > 0 && (
          <View style={styles.boxList}>
            <Text style={styles.boxTitle}>Hạng mục báo giá ({quote.items.length})</Text>
            {quote.items.map((it, idx) => (
              <View key={it.id ?? idx} style={styles.boxRow}>
                <Text style={styles.boxRowLeft} numberOfLines={2}>
                  {it.description || it.serviceName} (x{it.quantity})
                </Text>
                <Text style={styles.boxRowRight}>
                  {formatVND(it.totalPrice ?? it.quantity * it.unitPrice)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <MobilePaymentTermsList terms={quote.paymentTerms} totalAmount={Number(quote.totalAmount) || 0} />

        {quote.status !== 'CONVERTED' && (
          <View style={styles.actionBar}>
            {quote.status !== 'ACCEPTED' && (
              <AppButton
                title="Chấp nhận"
                isLoading={processing}
                onPress={() => onUpdateStatus('ACCEPTED')}
                style={styles.flex}
              />
            )}
            {quote.status !== 'REJECTED' && (
              <AppButton
                title="Từ chối"
                variant="secondary"
                isLoading={processing}
                onPress={() => onUpdateStatus('REJECTED')}
                style={styles.flex}
              />
            )}
            <AppButton
              title="Xóa"
              variant="danger"
              isLoading={processing}
              onPress={onDelete}
            />
          </View>
        )}

        {history.length > 0 && (
          <View style={styles.boxList}>
            <Text style={styles.boxTitle}>Lịch sử xử lý ({history.length})</Text>
            {history.map((h) => (
              <View key={h.id} style={styles.histItem}>
                <Text style={styles.histText}>{h.description || h.action}</Text>
                <Text style={styles.histTime}>{formatVnDateTime(h.createdAt)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    ) : null}
  </AppModal>
);

export const ContractFormModal: React.FC<{
  visible: boolean;
  isEditing: boolean;
  isSaving: boolean;
  customers: CustomerItem[];
  templates: ContractTemplateItem[];
  customerId: number | null;
  templateVersionId: number | null;
  contractName: string;
  contractCode: string;
  contractValue: string;
  startDate: string;
  endDate: string;
  contractContent: string;
  paymentTerms: ApiPaymentTerm[];
  onSelectCustomer: (id: number) => void;
  onSelectTemplateVersion: (versionId: number | null, content?: string) => void;
  onChangeName: (v: string) => void;
  onChangeCode: (v: string) => void;
  onChangeValue: (v: string) => void;
  onChangeStartDate: (v: string) => void;
  onChangeEndDate: (v: string) => void;
  onChangeContent: (v: string) => void;
  onChangePaymentTerms: (next: ApiPaymentTerm[]) => void;
  onClose: () => void;
  onSubmit: () => void;
}> = ({
  visible,
  isEditing,
  isSaving,
  customers,
  templates,
  customerId,
  templateVersionId,
  contractName,
  contractCode,
  contractValue,
  startDate,
  endDate,
  contractContent,
  paymentTerms,
  onSelectCustomer,
  onSelectTemplateVersion,
  onChangeName,
  onChangeCode,
  onChangeValue,
  onChangeStartDate,
  onChangeEndDate,
  onChangeContent,
  onChangePaymentTerms,
  onClose,
  onSubmit,
}) => (
  <AppModal
    visible={visible}
    title={isEditing ? 'Cập nhật hợp đồng' : 'Tạo hợp đồng mới'}
    onClose={onClose}
    footer={
      <View style={styles.footerRow}>
        <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
        <AppButton title="Lưu hợp đồng" isLoading={isSaving} onPress={onSubmit} style={styles.flex} />
      </View>
    }
  >
    {!isEditing && (
      <>
        <Text style={styles.label}>Khách hàng *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {customers.map((c) => {
            const active = customerId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => onSelectCustomer(c.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {c.customerName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {templates.length > 0 && (
          <>
            <Text style={styles.label}>Mẫu hợp đồng</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              <TouchableOpacity
                onPress={() => onSelectTemplateVersion(null)}
                style={[styles.chip, templateVersionId === null && styles.chipActive]}
              >
                <Text style={[styles.chipText, templateVersionId === null && styles.chipTextActive]}>
                  Soạn thủ công
                </Text>
              </TouchableOpacity>
              {templates.map((tpl) => {
                const ver = tpl.versions?.[0];
                if (!ver) return null;
                const active = templateVersionId === ver.id;
                return (
                  <TouchableOpacity
                    key={tpl.id}
                    onPress={() => onSelectTemplateVersion(ver.id, ver.content)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {tpl.templateName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}
      </>
    )}

    <Text style={styles.label}>Tên hợp đồng *</Text>
    <TextInput
      value={contractName}
      onChangeText={onChangeName}
      placeholder="Ví dụ: Hợp đồng triển khai hệ thống ERP"
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />

    <View style={styles.row2}>
      <View style={styles.flex}>
        <Text style={styles.label}>Mã hợp đồng</Text>
        <TextInput
          value={contractCode}
          onChangeText={onChangeCode}
          placeholder="Tự sinh nếu trống"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.label}>Giá trị (VNĐ) *</Text>
        <TextInput
          value={contractValue}
          onChangeText={onChangeValue}
          keyboardType="numeric"
          placeholder="50000000"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
      </View>
    </View>

    <View style={styles.row2}>
      <View style={styles.flex}>
        <Text style={styles.label}>Ngày bắt đầu</Text>
        <TextInput
          value={startDate}
          onChangeText={onChangeStartDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.label}>Ngày kết thúc</Text>
        <TextInput
          value={endDate}
          onChangeText={onChangeEndDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
      </View>
    </View>

    <MobilePaymentTermsEditor
      terms={paymentTerms}
      totalAmount={Number(contractValue) || 0}
      onChange={onChangePaymentTerms}
    />

    <Text style={styles.label}>Nội dung điều khoản</Text>
    <TextInput
      value={contractContent}
      onChangeText={onChangeContent}
      multiline
      numberOfLines={4}
      textAlignVertical="top"
      placeholder="Điều khoản thanh toán và bàn giao..."
      placeholderTextColor={COLORS.textMuted}
      style={[styles.input, { minHeight: 82 }]}
    />
  </AppModal>
);

export const ContractDetailModal: React.FC<{
  contract: ContractItem | null;
  signers: ContractSigner[];
  signingStatus: SigningStatusResponse | null;
  isLoading: boolean;
  isAddingSigner: boolean;
  onAddSigner: (payload: {
    signerName: string;
    signerEmail: string;
    signerRole: string;
  }) => Promise<boolean>;
  onDelete: () => void;
  onClose: () => void;
}> = ({
  contract,
  signers,
  signingStatus,
  isLoading,
  isAddingSigner,
  onAddSigner,
  onDelete,
  onClose,
}) => {
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signerRole, setSignerRole] = useState('Đại diện Khách hàng');

  const submitSigner = async () => {
    const ok = await onAddSigner({
      signerName: signerName.trim(),
      signerEmail: signerEmail.trim(),
      signerRole: signerRole.trim() || 'Đại diện Khách hàng',
    });
    if (ok) {
      setSignerName('');
      setSignerEmail('');
    }
  };

  return (
    <AppModal
      visible={Boolean(contract)}
      title={contract ? `HĐ ${contract.contractCode}` : 'Chi tiết hợp đồng'}
      subtitle={contract?.contractName}
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          {contract &&
            (contract.status === 'DRAFT' || contract.status === 'REJECTED') && (
              <AppButton title="Xóa HĐ" variant="danger" onPress={onDelete} />
            )}
          <AppButton title="Đóng" variant="secondary" onPress={onClose} style={styles.flex} />
        </View>
      }
    >
      {isLoading ? (
        <SkeletonBox height={100} />
      ) : contract ? (
        <View style={styles.stack}>
          <View style={styles.summaryStrip}>
            <Text style={styles.summaryLabel}>Giá trị hợp đồng:</Text>
            <Text style={styles.summaryVal}>{formatVND(contract.contractValue)}</Text>
          </View>
          <Text style={styles.metaText}>
            Khách hàng: {contract.customer?.customerName || `#${contract.customerId}`}
          </Text>
          <Text style={styles.metaText}>
            Thời hạn: {formatVnDate(contract.startDate)} → {formatVnDate(contract.endDate)}
          </Text>

          <MobilePaymentTermsList
            terms={contract.paymentTerms}
            totalAmount={Number(contract.contractValue) || 0}
          />

          {signingStatus && (
            <View style={styles.boxList}>
              <Text style={styles.boxTitle}>
                Tiến trình ký số SmartCA ({signingStatus.status})
              </Text>
              {signingStatus.transactionId && (
                <Text style={styles.metaText}>Mã GD: {signingStatus.transactionId}</Text>
              )}
              {(signingStatus.events || []).map((ev, i) => (
                <Text key={i} style={styles.histText}>
                  • {ev.eventMessage} ({formatVnDateTime(ev.eventTime)})
                </Text>
              ))}
            </View>
          )}

          <View style={styles.boxList}>
            <Text style={styles.boxTitle}>Người ký hợp đồng ({signers.length})</Text>
            {signers.length === 0 ? (
              <Text style={styles.metaText}>Chưa thêm người ký.</Text>
            ) : (
              signers.map((sg) => (
                <View key={sg.id} style={styles.boxRow}>
                  <View style={styles.flex}>
                    <Text style={styles.boxRowLeft}>
                      {sg.signerName} ({sg.signerRole})
                    </Text>
                    <Text style={styles.histTime}>{sg.signerEmail}</Text>
                  </View>
                  <StatusBadge
                    label={sg.signingStatus === 'SIGNED' ? 'Đã ký' : 'Chờ ký'}
                    tone={sg.signingStatus === 'SIGNED' ? 'success' : 'warning'}
                  />
                </View>
              ))
            )}
          </View>

          <View style={styles.boxList}>
            <Text style={styles.boxTitle}>Thêm người ký</Text>
            <TextInput
              value={signerName}
              onChangeText={setSignerName}
              placeholder="Họ và tên người ký *"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <TextInput
              value={signerEmail}
              onChangeText={setSignerEmail}
              placeholder="Email người ký *"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
            <TextInput
              value={signerRole}
              onChangeText={setSignerRole}
              placeholder="Vai trò (VD: Giám đốc Bên B)"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <AppButton
              title="Thêm người ký"
              variant="secondary"
              isLoading={isAddingSigner}
              onPress={() => void submitSigner()}
            />
          </View>
        </View>
      ) : null}
    </AppModal>
  );
};

export const AcceptanceFormModal: React.FC<{
  visible: boolean;
  editingItem: AcceptanceRecordItem | null;
  isSaving: boolean;
  contracts: ContractItem[];
  contractId: number | null;
  acceptanceDate: string;
  content: string;
  result: AcceptanceResultType;
  issues: string;
  onSelectContract: (id: number) => void;
  onChangeDate: (v: string) => void;
  onChangeContent: (v: string) => void;
  onChangeResult: (r: AcceptanceResultType) => void;
  onChangeIssues: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}> = ({
  visible,
  editingItem,
  isSaving,
  contracts,
  contractId,
  acceptanceDate,
  content,
  result,
  issues,
  onSelectContract,
  onChangeDate,
  onChangeContent,
  onChangeResult,
  onChangeIssues,
  onClose,
  onSubmit,
}) => (
  <AppModal
    visible={visible}
    title={editingItem ? `Cập nhật NT ${editingItem.acceptanceCode}` : 'Lập biên bản nghiệm thu'}
    onClose={onClose}
    footer={
      <View style={styles.footerRow}>
        <AppButton title="Hủy" variant="secondary" onPress={onClose} style={styles.flex} />
        <AppButton title="Lưu nghiệm thu" isLoading={isSaving} onPress={onSubmit} style={styles.flex} />
      </View>
    }
  >
    {!editingItem && (
      <>
        <Text style={styles.label}>Hợp đồng nghiệm thu *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {contracts.map((c) => {
            const active = contractId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => onSelectContract(c.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {c.contractCode} - {c.contractName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </>
    )}

    <Text style={styles.label}>Ngày nghiệm thu (YYYY-MM-DD)</Text>
    <TextInput value={acceptanceDate} onChangeText={onChangeDate} style={styles.input} />

    <Text style={styles.label}>Kết quả nghiệm thu *</Text>
    <View style={styles.chipsRow}>
      {(
        [
          { key: 'PASSED', label: 'Đạt' },
          { key: 'NEED_FIX', label: 'Cần sửa' },
          { key: 'FAILED', label: 'Không đạt' },
        ] as { key: AcceptanceResultType; label: string }[]
      ).map((opt) => {
        const active = result === opt.key;
        return (
          <TouchableOpacity
            key={opt.key}
            onPress={() => onChangeResult(opt.key)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>

    <Text style={styles.label}>Nội dung hạng mục nghiệm thu *</Text>
    <TextInput
      value={content}
      onChangeText={onChangeContent}
      multiline
      numberOfLines={3}
      textAlignVertical="top"
      placeholder="Nghiệm thu bàn giao hoàn chỉnh..."
      placeholderTextColor={COLORS.textMuted}
      style={[styles.input, { minHeight: 74 }]}
    />

    <Text style={styles.label}>Ghi chú / Vấn đề tồn đọng</Text>
    <TextInput
      value={issues}
      onChangeText={onChangeIssues}
      placeholder="Nếu có..."
      placeholderTextColor={COLORS.textMuted}
      style={styles.input}
    />
  </AppModal>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerRow: { flexDirection: 'row', gap: SPACING.sm },
  stack: { gap: SPACING.sm },
  row2: { flexDirection: 'row', gap: SPACING.sm },
  label: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  summaryLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  summaryVal: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  metaText: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary },
  noteBox: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textPrimary,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  boxList: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    gap: 6,
  },
  boxTitle: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.textPrimary },
  boxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  boxRowLeft: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.textPrimary, fontWeight: '600' },
  boxRowRight: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  histItem: { paddingTop: 4, borderTopWidth: 1, borderTopColor: COLORS.border },
  histText: { fontSize: FONT_SIZE.xs, color: COLORS.textPrimary },
  histTime: { fontSize: 10.5, color: COLORS.textMuted },
  actionBar: { flexDirection: 'row', gap: 8 },
  payBox: { gap: 8, marginTop: 4 },
  payHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  paySum: { fontSize: FONT_SIZE.xs, fontWeight: '800', color: COLORS.primary },
  payRowCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: 6,
  },
  payFieldLabel: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  payWarn: { fontSize: FONT_SIZE.xs, color: COLORS.danger, fontWeight: '600' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});

export const ConvertQuoteModal: React.FC<{
  quote: QuotationItem | null;
  startDate: string;
  isConverting: boolean;
  onChangeStartDate: (v: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ quote, startDate, isConverting, onChangeStartDate, onClose, onConfirm }) => (
  <AppModal
    visible={Boolean(quote)}
    title={quote ? `Chuyển báo giá ${quote.quotationCode}` : 'Chuyển báo giá thành HĐ'}
    subtitle="Chọn ngày bắt đầu (ngày ký) hợp đồng"
    onClose={onClose}
    footer={
      <View style={styles.footerRow}>
        <AppButton
          title="Hủy"
          variant="secondary"
          disabled={isConverting}
          onPress={onClose}
          style={styles.flex}
        />
        <AppButton
          title={isConverting ? 'Đang tạo...' : 'Tạo hợp đồng'}
          isLoading={isConverting}
          onPress={onConfirm}
          style={styles.flex}
        />
      </View>
    }
  >
    {quote && (
      <View style={styles.stack}>
        <View style={styles.summaryStrip}>
          <Text style={styles.summaryLabel}>Tổng giá trị:</Text>
          <Text style={styles.summaryVal}>{formatVND(quote.totalAmount)}</Text>
        </View>
        <Text style={styles.metaText}>
          Khách hàng: {quote.customer?.customerName || `ID ${quote.customerId}`}
        </Text>
        <Text style={styles.label}>Ngày bắt đầu hợp đồng (YYYY-MM-DD)</Text>
        <TextInput
          value={startDate}
          onChangeText={onChangeStartDate}
          placeholder="VD: 2026-12-10"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.metaText}>
          Các đợt thanh toán chưa có ngày hạn sẽ được tự động tính từ ngày này. Bỏ trống sẽ lấy
          ngày hôm nay.
        </Text>
      </View>
    )}
  </AppModal>
);
