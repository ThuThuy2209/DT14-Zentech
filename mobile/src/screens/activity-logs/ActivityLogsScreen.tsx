// src/screens/activity-logs/ActivityLogsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { getActivityLogs, type ActivityLogItem } from '../../services/activityLogService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDateTime } from '../../utils/dateVn';

const ENTITY_FILTERS: { key: string; label: string }[] = [
  { key: '', label: 'Tất cả' },
  { key: 'APPROVAL_REQUEST', label: 'Phê duyệt' },
  { key: 'PURCHASE_INVOICE', label: 'HĐ mua' },
  { key: 'SALES_INVOICE', label: 'HĐ bán' },
  { key: 'EXPENSE', label: 'Chi phí' },
  { key: 'LEGAL_OBLIGATION_PERIOD', label: 'Pháp lý' },
  { key: 'BANK_RECONCILIATION', label: 'Sao kê' },
];

const getEntityMeta = (entityType: string): { label: string; tone: BadgeTone } => {
  switch (entityType) {
    case 'APPROVAL_REQUEST':
      return { label: 'Phê duyệt', tone: 'warning' };
    case 'PURCHASE_INVOICE':
      return { label: 'HĐ mua', tone: 'info' };
    case 'SALES_INVOICE':
      return { label: 'HĐ bán', tone: 'primary' };
    case 'EXPENSE':
      return { label: 'Chi phí', tone: 'neutral' };
    case 'LEGAL_OBLIGATION':
    case 'LEGAL_OBLIGATION_PERIOD':
      return { label: 'Pháp lý', tone: 'success' };
    case 'BANK_RECONCILIATION':
      return { label: 'Sao kê', tone: 'info' };
    default:
      return { label: entityType || 'Hệ thống', tone: 'neutral' };
  }
};

export const ActivityLogsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [entityFilter, setEntityFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const loadLogs = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const res = await getActivityLogs({
          page: 1,
          limit: 60,
          entityType: entityFilter || undefined,
          search: search.trim() || undefined,
        });
        if (res.success && res.data) {
          setLogs(res.data.items || []);
          setTotal(Number(res.data.total ?? res.data.items?.length ?? 0));
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [entityFilter, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadLogs(), 250);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Nhật ký hoạt động"
        subtitle={`${total} bản ghi thao tác`}
        onPressBack={() => navigation.goBack()}
      />

      <View style={styles.filterPanel}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm thao tác, nội dung..."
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
          {ENTITY_FILTERS.map((f) => {
            const active = entityFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key || 'ALL'}
                activeOpacity={0.8}
                onPress={() => setEntityFilter(f.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <AppCard key={`ask-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="40%" height={14} />
              <SkeletonBox width="90%" height={15} />
            </AppCard>
          ))}
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadLogs(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="time-outline"
              title="Chưa có nhật ký hoạt động"
              description="Các thao tác duyệt hồ sơ, hóa đơn và thuế sẽ lưu tại đây."
            />
          }
          renderItem={({ item }) => {
            const meta = getEntityMeta(item.entityType);
            const actor = item.user?.fullName || item.user?.username || 'Hệ thống';
            return (
              <TouchableOpacity activeOpacity={0.82} onPress={() => setSelectedLog(item)}>
                <AppCard style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.leftRow}>
                      <StatusBadge label={meta.label} tone={meta.tone} />
                      <Text style={styles.actorText} numberOfLines={1}>
                        {actor}
                      </Text>
                    </View>
                    <Text style={styles.timeText}>{formatVnDateTime(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.descText} numberOfLines={2}>
                    {item.description || item.action}
                  </Text>
                </AppCard>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Modal chi tiết bản ghi nhật ký */}
      <AppModal
        visible={Boolean(selectedLog)}
        title={`Nhật ký #${selectedLog?.id ?? ''}`}
        subtitle={selectedLog ? formatVnDateTime(selectedLog.createdAt) : undefined}
        boxed
        onClose={() => setSelectedLog(null)}
        footer={
          <AppButton
            title="Đóng"
            variant="secondary"
            fullWidth
            onPress={() => setSelectedLog(null)}
          />
        }
      >
        <View style={styles.detailList}>
          <Text style={styles.detailMeta}>
            Phân hệ: {selectedLog ? getEntityMeta(selectedLog.entityType).label : '—'} (#
            {selectedLog?.entityId ?? '—'})
          </Text>
          <Text style={styles.detailMeta}>
            Người thực hiện:{' '}
            {selectedLog?.user?.fullName || selectedLog?.user?.username || 'Hệ thống'}
          </Text>
          <Text style={styles.detailMeta}>Mã hành động: {selectedLog?.action || '—'}</Text>
          <Text style={styles.detailBody}>
            {selectedLog?.description || 'Không có mô tả chi tiết.'}
          </Text>
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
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
  itemCard: { padding: SPACING.md, gap: 6 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftRow: { flex: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  actorText: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  timeText: { flexShrink: 0, fontSize: 11, color: COLORS.textMuted },
  descText: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, lineHeight: 19 },
  detailList: { gap: 6 },
  detailMeta: { fontSize: FONT_SIZE.xs, color: COLORS.textSecondary, fontWeight: '600' },
  detailBody: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
    lineHeight: 20,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
