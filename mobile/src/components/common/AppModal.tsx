// src/components/common/AppModal.tsx
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';

interface AppModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Bọc nội dung trong khung nền xám có viền cuộn mượt (dùng cho modal Xem chi tiết) */
  boxed?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Modal chuẩn di động: tách khung viền ngoài và contentContainerStyle bên trong ScrollView
 * để tránh lỗi Android cắt nửa dòng cuối và lỗi tràn bàn phím.
 */
export const AppModal: React.FC<AppModalProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  boxed = false,
  footer,
  children,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const scrollMaxHeight = Math.max(220, Math.round(windowHeight * (boxed ? 0.52 : 0.56)));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title} numberOfLines={3}>
                {title}
              </Text>
              {Boolean(subtitle) && (
                <Text style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              )}
            </View>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {boxed ? (
            <View style={styles.boxedFrame}>
              <ScrollView
                style={[styles.scrollBase, { maxHeight: scrollMaxHeight }]}
                contentContainerStyle={styles.boxedContent}
                showsVerticalScrollIndicator
                nestedScrollEnabled
              >
                {children}
              </ScrollView>
            </View>
          ) : (
            <ScrollView
              style={[styles.scrollBase, { maxHeight: scrollMaxHeight }]}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
              nestedScrollEnabled
            >
              {children}
            </ScrollView>
          )}

          {Boolean(footer) && <View style={styles.footer}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  headerText: {
    flex: 1,
    flexShrink: 1,
    gap: 3,
  },
  title: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  subtitle: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxedFrame: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  scrollBase: {
    flexGrow: 0,
  },
  boxedContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  formContent: {
    gap: 8,
    paddingBottom: 6,
  },
  footer: {
    marginTop: 2,
  },
});
