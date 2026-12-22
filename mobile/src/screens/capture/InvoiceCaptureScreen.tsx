// src/screens/capture/InvoiceCaptureScreen.tsx
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppButton, AppCard, ScreenHeader, StatusBadge } from '../../components/common';
import type { MainTabParamList } from '../../navigation/RootNavigator';
import {
  uploadPurchaseInvoiceFile,
  type MobileUploadFile,
  type PurchaseInvoiceItem,
  type UploadPurchaseInvoiceResult,
} from '../../services/invoiceService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

type CaptureNav = BottomTabNavigationProp<MainTabParamList, 'Capture'>;

const buildPickedImageFile = (asset: ImagePicker.ImagePickerAsset): MobileUploadFile => {
  const mime = (asset.mimeType || '').toLowerCase();
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  return {
    uri: asset.uri,
    name: asset.fileName || `hoa-don-${Date.now()}.${ext}`,
    mimeType: asset.mimeType || (ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg'),
  };
};

export const InvoiceCaptureScreen: React.FC = () => {
  const navigation = useNavigation<CaptureNav>();

  const [selectedFile, setSelectedFile] = useState<MobileUploadFile | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [ocrResult, setOcrResult] = useState<UploadPurchaseInvoiceResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleOpenCamera = async () => {
    setErrorMsg('');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Chưa có quyền Camera',
        'Vui lòng cấp quyền Camera cho ứng dụng trong phần Cài đặt điện thoại để chụp hóa đơn.'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets?.[0]) {
      setSelectedFile(buildPickedImageFile(result.assets[0]));
      setOcrResult(null);
    }
  };

  const handlePickGallery = async () => {
    setErrorMsg('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Chưa có quyền Thư viện ảnh',
        'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh hóa đơn.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets?.[0]) {
      setSelectedFile(buildPickedImageFile(result.assets[0]));
      setOcrResult(null);
    }
  };

  const handlePickDocument = async () => {
    setErrorMsg('');
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setSelectedFile({
        uri: asset.uri,
        name: asset.name || `chung-tu-${Date.now()}.pdf`,
        mimeType: asset.mimeType || 'application/pdf',
      });
      setOcrResult(null);
    }
  };

  const handleUploadOcr = async () => {
    if (!selectedFile) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      const res = await uploadPurchaseInvoiceFile(selectedFile);
      if (res.success && res.data) {
        setOcrResult(res.data);
        Alert.alert(
          'Trích xuất OCR thành công',
          'Hóa đơn đã được lưu và đối chiếu tự động MST & trùng lặp.'
        );
      } else {
        setErrorMsg(res.message || 'Không thể tải lên và trích xuất hóa đơn.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const extractedInvoice: Partial<PurchaseInvoiceItem> | null = ocrResult
    ? ocrResult.invoice || ocrResult
    : null;
  const isImageFile = Boolean(selectedFile?.mimeType?.startsWith('image/'));

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Chụp hóa đơn"
        subtitle="Trích xuất tự động ảnh & PDF"
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Khối 3 nguồn chọn tệp */}
        <AppCard style={styles.pickerCard}>
          <Text style={styles.sectionHeading}>Nguồn chứng từ</Text>
          <Text style={styles.sectionSub}>
            Ảnh JPG/PNG/WEBP hoặc PDF (tối đa 15MB)
          </Text>

          <AppButton
            title="Camera"
            onPress={() => void handleOpenCamera()}
            fullWidth
            disabled={isUploading}
            leftIcon={<Ionicons name="camera" size={18} color={COLORS.textInverse} />}
          />

          <View style={styles.secondaryRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isUploading}
              onPress={() => void handlePickGallery()}
              style={styles.pickTile}
            >
              <View style={styles.pickTileIcon}>
                <Ionicons name="images-outline" size={20} color={COLORS.primary} />
              </View>
              <Text style={styles.pickTileLabel}>Thư viện</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isUploading}
              onPress={() => void handlePickDocument()}
              style={styles.pickTile}
            >
              <View style={styles.pickTileIcon}>
                <Ionicons name="cloud-upload-outline" size={20} color={COLORS.primary} />
              </View>
              <Text style={styles.pickTileLabel}>Tải lên</Text>
            </TouchableOpacity>
          </View>
        </AppCard>

        {Boolean(errorMsg) && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {/* Khối xem trước tệp đã chọn */}
        {selectedFile && (
          <AppCard style={styles.previewCard}>
            <View style={styles.previewHead}>
              <View style={styles.previewHeadLeft}>
                <Ionicons
                  name={isImageFile ? 'image-outline' : 'document-text-outline'}
                  size={18}
                  color={COLORS.primary}
                />
                <Text style={styles.fileName} numberOfLines={1}>
                  {selectedFile.name}
                </Text>
              </View>
              <StatusBadge label={isImageFile ? 'Ảnh' : 'PDF'} tone="primary" />
            </View>

            {isImageFile ? (
              <View style={styles.imageFrame}>
                <Image
                  source={{ uri: selectedFile.uri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              </View>
            ) : (
              <View style={styles.pdfPreviewBox}>
                <Ionicons name="document-text" size={34} color={COLORS.primary} />
                <Text style={styles.pdfHint}>Tệp PDF sẵn sàng trích xuất</Text>
              </View>
            )}

            {isUploading && (
              <View style={styles.uploadingBox}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.uploadingText}>
                  Đang trích xuất dữ liệu (10–30 giây)...
                </Text>
              </View>
            )}

            <View style={styles.previewActions}>
              <AppButton
                title="Chọn lại"
                variant="secondary"
                disabled={isUploading}
                onPress={() => {
                  setSelectedFile(null);
                  setOcrResult(null);
                  setErrorMsg('');
                }}
                style={styles.flex}
              />
              <AppButton
                title={isUploading ? 'Đang xử lý...' : 'Trích xuất'}
                isLoading={isUploading}
                onPress={() => void handleUploadOcr()}
                style={styles.flexBig}
                leftIcon={<Ionicons name="sparkles-outline" size={16} color={COLORS.textInverse} />}
              />
            </View>
          </AppCard>
        )}

        {/* Kết quả OCR trả về từ Backend */}
        {extractedInvoice && (
          <AppCard style={styles.resultCard}>
            <View style={styles.resultHead}>
              <View style={styles.resultHeadLeft}>
                <Ionicons
                  name={extractedInvoice.ocrStatus === 'FAILED' ? 'alert-circle' : 'checkmark-circle'}
                  size={20}
                  color={extractedInvoice.ocrStatus === 'FAILED' ? COLORS.warning : COLORS.success}
                />
                <Text style={styles.resultTitle}>Kết quả trích xuất</Text>
              </View>
              <StatusBadge
                label={
                  extractedInvoice.ocrStatus === 'FAILED'
                    ? 'OCR chưa đủ'
                    : extractedInvoice.duplicateStatus === 'DUPLICATE'
                      ? 'Trùng lặp'
                      : extractedInvoice.buyerTaxStatus === 'MISMATCHED'
                        ? 'Sai MST mua'
                        : 'Hợp lệ'
                }
                tone={
                  extractedInvoice.duplicateStatus === 'DUPLICATE'
                    ? 'danger'
                    : extractedInvoice.ocrStatus === 'FAILED' ||
                        extractedInvoice.buyerTaxStatus === 'MISMATCHED'
                      ? 'warning'
                      : 'success'
                }
              />
            </View>

            <View style={styles.resultRows}>
              <ResultLine label="Số hóa đơn" value={extractedInvoice.invoiceNumber || '—'} />
              <ResultLine label="Nhà cung cấp" value={extractedInvoice.supplierName || '—'} />
              <ResultLine label="MST người bán" value={extractedInvoice.sellerTaxCode || '—'} />
              <ResultLine label="MST người mua" value={extractedInvoice.buyerTaxCode || '—'} />
              <ResultLine label="Ngày hóa đơn" value={formatVnDate(extractedInvoice.invoiceDate)} />
              {extractedInvoice.subtotal != null && (
                <ResultLine label="Tiền trước thuế" value={formatVND(extractedInvoice.subtotal)} />
              )}
              {extractedInvoice.taxAmount != null && (
                <ResultLine label="Thuế GTGT" value={formatVND(extractedInvoice.taxAmount)} />
              )}
              <ResultLine
                label="Tổng thanh toán"
                value={formatVND(extractedInvoice.totalAmount)}
                highlight
              />
            </View>

            <View style={styles.previewActions}>
              <AppButton
                title="Chụp tiếp"
                variant="secondary"
                onPress={() => {
                  setSelectedFile(null);
                  setOcrResult(null);
                }}
                style={styles.flex}
              />
              <AppButton
                title="Danh sách HĐ"
                onPress={() => navigation.navigate('Invoices')}
                style={styles.flexBig}
                leftIcon={<Ionicons name="receipt-outline" size={16} color={COLORS.textInverse} />}
              />
            </View>
          </AppCard>
        )}
      </ScrollView>
    </View>
  );
};

const ResultLine: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight = false,
}) => (
  <View style={styles.resultLine}>
    <Text style={styles.resultLabel}>{label}</Text>
    <Text
      style={[
        styles.resultVal,
        highlight && { color: COLORS.primary, fontWeight: '800', fontSize: FONT_SIZE.md },
      ]}
    >
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  flexBig: { flex: 1.5 },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: 32 },
  pickerCard: { gap: SPACING.md },
  sectionHeading: { fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.textPrimary },
  sectionSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, lineHeight: 18 },
  secondaryRow: { flexDirection: 'row', gap: SPACING.md },
  pickTile: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    gap: 6,
  },
  pickTileIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickTileLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textPrimary },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADIUS.md,
  },
  errorText: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.danger, fontWeight: '600' },
  previewCard: { gap: SPACING.md },
  previewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  previewHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  fileName: { flex: 1, fontSize: FONT_SIZE.sm, fontWeight: '700', color: COLORS.textPrimary },
  imageFrame: {
    height: 240,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  pdfPreviewBox: {
    paddingVertical: 28,
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    gap: 8,
  },
  pdfHint: { fontSize: FONT_SIZE.xs, fontWeight: '600', color: COLORS.primary },
  uploadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  uploadingText: { flex: 1, fontSize: FONT_SIZE.xs, color: COLORS.primary, fontWeight: '600' },
  previewActions: { flexDirection: 'row', gap: SPACING.sm },
  resultCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primaryAccent,
    gap: SPACING.md,
  },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultHeadLeft: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultTitle: {
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  resultRows: { gap: 8 },
  resultLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  resultLabel: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, fontWeight: '600' },
  resultVal: { flex: 1, textAlign: 'right', fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, fontWeight: '600' },
});
