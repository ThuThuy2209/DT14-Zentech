// src/screens/documents/DocumentsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useNavigation } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import {
  deleteDocument,
  getDocuments,
  uploadMobileDocument,
  type DocumentItem,
  type DocumentSummaryCounts,
} from '../../services/documentService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate } from '../../utils/dateVn';

const DOC_FILTERS: { key: string; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'ACCEPTANCE', label: 'Nghiệm thu' },
  { key: 'TAX', label: 'Thuế & Pháp lý' },
  { key: 'OTHER', label: 'Khác' },
];

const UPLOAD_TYPE_OPTIONS: { key: string; label: string }[] = [
  { key: 'CONTRACT', label: 'Hợp đồng' },
  { key: 'INVOICE', label: 'Hóa đơn' },
  { key: 'ACCEPTANCE', label: 'Nghiệm thu' },
  { key: 'TAX', label: 'Hồ sơ thuế & Tờ khai' },
  { key: 'LEGAL_EVIDENCE', label: 'Chứng từ pháp lý' },
  { key: 'OTHER', label: 'Tài liệu khác' },
];

const getFilterCount = (summary: DocumentSummaryCounts | null, key: string): number | null => {
  if (!summary) return null;
  switch (key) {
    case 'ALL':
      return summary.totalAll;
    case 'CONTRACT':
      return summary.contractCount;
    case 'INVOICE':
      return summary.invoiceCount;
    case 'ACCEPTANCE':
      return summary.acceptanceCount;
    case 'TAX':
      return summary.taxLegalCount;
    case 'OTHER':
      return summary.otherCount;
    default:
      return null;
  }
};

const getDocBadge = (type?: string | null): { label: string; tone: BadgeTone } => {
  switch ((type || '').trim().toUpperCase()) {
    case 'CONTRACT':
      return { label: 'Hợp đồng', tone: 'primary' };
    case 'INVOICE':
      return { label: 'Hóa đơn', tone: 'info' };
    case 'PURCHASE_INVOICE':
      return { label: 'HĐ mua vào', tone: 'info' };
    case 'SALES_INVOICE':
      return { label: 'HĐ bán ra', tone: 'info' };
    case 'ACCEPTANCE':
    case 'ACCEPTANCE_EVIDENCE':
      return { label: 'Nghiệm thu', tone: 'success' };
    case 'TAX':
      return { label: 'Hồ sơ thuế', tone: 'warning' };
    case 'LEGAL':
    case 'LEGAL_EVIDENCE':
      return { label: 'Chứng từ pháp lý', tone: 'warning' };
    case 'EMAIL_ATTACHMENT':
      return { label: 'Đính kèm email', tone: 'neutral' };
    case 'OTHER':
    case '':
      return { label: 'Khác', tone: 'neutral' };
    default:
      return { label: type || 'Khác', tone: 'neutral' };
  }
};

const formatFileSize = (bytes?: number | null): string => {
  const b = Number(bytes || 0);
  if (!b || b <= 0) return '—';
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(b / 1024))} KB`;
};

export const DocumentsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [summary, setSummary] = useState<DocumentSummaryCounts | null>(null);
  const [total, setTotal] = useState<number>(0);
  const [docType, setDocType] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Upload modal
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [pickedFile, setPickedFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
  } | null>(null);
  const [docName, setDocName] = useState<string>('');
  const [uploadType, setUploadType] = useState<string>('CONTRACT');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);

  const loadDocuments = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const res = await getDocuments({
          page: 1,
          limit: 50,
          documentType: docType === 'ALL' ? undefined : docType,
          search: search.trim() || undefined,
        });
        if (res.success && res.data) {
          setDocs(res.data.items || []);
          setTotal(Number(res.data.total ?? res.data.items?.length ?? 0));
          setSummary(res.data.summary ?? null);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [docType, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadDocuments(), 250);
    return () => clearTimeout(timer);
  }, [loadDocuments]);

  const handlePickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*', '*/*'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const asset = res.assets[0];
      setPickedFile({
        uri: asset.uri,
        name: asset.name || `tai-lieu-${Date.now()}.pdf`,
        mimeType: asset.mimeType || 'application/pdf',
      });
      if (!docName.trim()) {
        setDocName(asset.name || '');
      }
    }
  };

  const handleUpload = async () => {
    if (!pickedFile) {
      Alert.alert('Chưa chọn tệp', 'Vui lòng chọn tệp từ điện thoại.');
      return;
    }
    setIsUploading(true);
    try {
      const res = await uploadMobileDocument({
        uri: pickedFile.uri,
        name: pickedFile.name,
        mimeType: pickedFile.mimeType,
        documentName: docName.trim() || pickedFile.name,
        documentType: uploadType,
      });
      if (res.success) {
        setShowUploadModal(false);
        setPickedFile(null);
        setDocName('');
        Alert.alert('Thành công', 'Đã tải tệp lên kho tài liệu!');
        await loadDocuments(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tải tệp lên.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = (item: DocumentItem) => {
    Alert.alert('Xóa tài liệu?', item.documentName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteDocument(item.id);
          if (res.success) {
            await loadDocuments(true);
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa tài liệu.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Kho tài liệu"
        subtitle={`${total} tệp lưu trữ`}
        onPressBack={() => navigation.goBack()}
        rightSlot={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setPickedFile(null);
              setDocName('');
              setShowUploadModal(true);
            }}
            style={styles.addHeaderBtn}
          >
            <Ionicons name="cloud-upload-outline" size={15} color={COLORS.textInverse} />
            <Text style={styles.addHeaderText}>Tải lên</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.filterPanel}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm tên tài liệu..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {DOC_FILTERS.map((f) => {
            const active = docType === f.key;
            const count = getFilterCount(summary, f.key);
            return (
              <TouchableOpacity
                key={f.key}
                activeOpacity={0.8}
                onPress={() => setDocType(f.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {count !== null ? `${f.label} (${count})` : f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 4 }).map((_, idx) => (
            <AppCard key={`docsk-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="35%" height={14} />
              <SkeletonBox width="85%" height={16} />
            </AppCard>
          ))}
        </View>
      ) : (
        <FlatList
          data={docs}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadDocuments(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="folder-open-outline"
              title="Kho tài liệu đang trống"
              actionLabel="Tải tệp lên"
              onAction={() => setShowUploadModal(true)}
            />
          }
          renderItem={({ item }) => {
            const badge = getDocBadge(item.documentType);
            const isPdf = (item.fileType || item.documentName || '').toLowerCase().includes('pdf');
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowTop}>
                  <View style={styles.fileIconBox}>
                    <Ionicons
                      name={isPdf ? 'document-text-outline' : 'image-outline'}
                      size={18}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={styles.titleBlock}>
                    <Text style={styles.docTitle} numberOfLines={2}>
                      {item.documentName}
                    </Text>
                    <Text style={styles.metaSub}>
                      {formatFileSize(item.fileSize)} •{' '}
                      {formatVnDate(item.uploadedAt || item.createdAt)}
                    </Text>
                  </View>
                  <StatusBadge label={badge.label} tone={badge.tone} />
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setSelectedDoc(item)}
                    style={[styles.miniBtn, styles.miniBtnSoft]}
                  >
                    <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Chi tiết</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleDelete(item)}
                    style={styles.deleteBtn}
                  >
                    <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    <Text style={[styles.miniBtnText, { color: COLORS.danger }]}>Xóa</Text>
                  </TouchableOpacity>
                </View>
              </AppCard>
            );
          }}
        />
      )}

      {/* Modal Xem chi tiết tài liệu */}
      <AppModal
        visible={Boolean(selectedDoc)}
        title={selectedDoc?.documentName || 'Chi tiết tài liệu'}
        boxed
        onClose={() => setSelectedDoc(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setSelectedDoc(null)}
          />
        }
      >
        <View style={{ gap: 6 }}>
          <Text style={styles.modalLabel}>
            Phân loại: {getDocBadge(selectedDoc?.documentType).label}
          </Text>
          <Text style={styles.modalLabel}>
            Dung lượng: {formatFileSize(selectedDoc?.fileSize)}
          </Text>
          <Text style={styles.modalLabel}>
            Định dạng: {selectedDoc?.fileType || '—'}
          </Text>
          <Text style={styles.modalLabel}>
            Ngày tải lên: {formatVnDate(selectedDoc?.uploadedAt || selectedDoc?.createdAt)}
          </Text>
          <Text style={styles.modalLabel}>
            Người tải:{' '}
            {selectedDoc?.uploader?.fullName || selectedDoc?.uploader?.username || 'Hệ thống'}
          </Text>
        </View>
      </AppModal>

      {/* Modal Tải tài liệu mới lên kho */}
      <AppModal
        visible={showUploadModal}
        title="Tải tài liệu lên kho"
        onClose={() => setShowUploadModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowUploadModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Tải lên"
              isLoading={isUploading}
              onPress={() => void handleUpload()}
              style={styles.flex}
            />
          </View>
        }
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void handlePickFile()}
          style={styles.pickBox}
        >
          <Ionicons name="document-attach-outline" size={22} color={COLORS.primary} />
          <Text style={styles.pickBoxText} numberOfLines={1}>
            {pickedFile ? pickedFile.name : 'Chạm để chọn tệp PDF / Ảnh...'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.modalLabel}>Tên hiển thị</Text>
        <TextInput
          value={docName}
          onChangeText={setDocName}
          placeholder="Tên tài liệu..."
          style={styles.modalInput}
        />

        <Text style={styles.modalLabel}>Phân loại</Text>
        <View style={styles.typeWrap}>
          {UPLOAD_TYPE_OPTIONS.map((t) => {
            const active = uploadType === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setUploadType(t.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  addHeaderText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  filterPanel: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, paddingVertical: 5 },
  chipsRow: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  chipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  listContent: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 8 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  fileIconBox: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { flex: 1, flexShrink: 1, gap: 2 },
  docTitle: { fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  metaSub: { fontSize: 11, color: COLORS.textMuted },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  miniBtnSoft: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerBg,
  },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700' },
  pickBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  pickBoxText: { flex: 1, fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  modalInput: {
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
  typeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
