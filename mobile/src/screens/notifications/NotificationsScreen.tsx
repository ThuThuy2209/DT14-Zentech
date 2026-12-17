// src/screens/notifications/NotificationsScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
} from '../../components/common';
import { useBadges } from '../../context/BadgeContext';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  syncNotificationAlerts,
  type NotificationItemData,
} from '../../services/notificationService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDateTime } from '../../utils/dateVn';

type FilterMode = 'ALL' | 'UNREAD';

const getNotificationIcon = (
  type: string
): { name: keyof typeof Ionicons.glyphMap; color: string; bg: string } => {
  const upper = (type || '').toUpperCase();
  if (upper.includes('DEBT') || upper.includes('OVERDUE')) {
    return { name: 'alert-circle-outline', color: COLORS.danger, bg: COLORS.dangerBg };
  }
  if (upper.includes('LEGAL') || upper.includes('TAX')) {
    return { name: 'calendar-outline', color: COLORS.warning, bg: COLORS.warningBg };
  }
  if (upper.includes('APPROVAL')) {
    return { name: 'checkmark-done-outline', color: COLORS.primary, bg: COLORS.primarySoft };
  }
  return { name: 'notifications-outline', color: COLORS.info, bg: COLORS.infoBg };
};

export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { setUnreadNotifications } = useBadges();

  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');
  const [items, setItems] = useState<NotificationItemData[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);

  const loadNotifications = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const res = await getNotifications({
          isRead: filterMode === 'UNREAD' ? false : undefined,
          page: 1,
          limit: 50,
        });
        if (res.success && res.data) {
          setItems(res.data.items || []);
          const unread = Number(res.data.unreadCount || 0);
          setUnreadCount(unread);
          setUnreadNotifications(unread);
        } else {
          Alert.alert('Lỗi', res.message || 'Không thể tải danh sách thông báo.');
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [filterMode, setUnreadNotifications]
  );

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleSyncAlerts = async () => {
    setIsSyncing(true);
    try {
      const res = await syncNotificationAlerts();
      if (res.success) {
        const created = res.data?.createdCount ?? 0;
        Alert.alert(
          'Đồng bộ cảnh báo',
          created > 0
            ? `Đã tạo mới ${created} cảnh báo công nợ / nghĩa vụ pháp lý.`
            : 'Hệ thống đã đồng bộ — không có cảnh báo phát sinh mới.'
        );
        await loadNotifications(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đồng bộ cảnh báo.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleMarkAllRead = async () => {
    setIsMarkingAll(true);
    try {
      const res = await markAllNotificationsAsRead();
      if (res.success) {
        setItems((prev) =>
          filterMode === 'UNREAD' ? [] : prev.map((n) => ({ ...n, isRead: true }))
        );
        setUnreadCount(0);
        setUnreadNotifications(0);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đánh dấu đã đọc tất cả.');
      }
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handlePressItem = async (item: NotificationItemData) => {
    if (item.isRead) return;
    const res = await markNotificationAsRead(item.id);
    if (res.success) {
      const nextUnread = Math.max(0, unreadCount - 1);
      setUnreadCount(nextUnread);
      setUnreadNotifications(nextUnread);
      setItems((prev) =>
        filterMode === 'UNREAD'
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
    }
  };

  const handleDeleteItem = (item: NotificationItemData) => {
    Alert.alert('Xóa thông báo?', item.title, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteNotification(item.id);
          if (res.success) {
            setItems((prev) => prev.filter((n) => n.id !== item.id));
            if (!item.isRead) {
              const nextUnread = Math.max(0, unreadCount - 1);
              setUnreadCount(nextUnread);
              setUnreadNotifications(nextUnread);
            }
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa thông báo.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Thông báo & Cảnh báo"
        subtitle={`${unreadCount} thông báo chưa đọc`}
        onPressBack={() => navigation.goBack()}
      />

      {/* Thanh lọc & Hành động nhanh */}
      <View style={styles.toolbar}>
        <View style={styles.filterRow}>
          {(['ALL', 'UNREAD'] as FilterMode[]).map((mode) => {
            const active = filterMode === mode;
            return (
              <TouchableOpacity
                key={mode}
                activeOpacity={0.8}
                onPress={() => setFilterMode(mode)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {mode === 'ALL' ? 'Tất cả' : `Chưa đọc (${unreadCount})`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.actionRow}>
          <AppButton
            title="Quét cảnh báo"
            variant="secondary"
            isLoading={isSyncing}
            onPress={() => void handleSyncAlerts()}
            style={styles.smallBtn}
            leftIcon={<Ionicons name="refresh-outline" size={15} color={COLORS.primary} />}
          />
          {unreadCount > 0 && (
            <AppButton
              title="Đọc hết"
              variant="ghost"
              isLoading={isMarkingAll}
              onPress={() => void handleMarkAllRead()}
              style={styles.smallBtn}
              leftIcon={<Ionicons name="checkmark-done" size={15} color={COLORS.primary} />}
            />
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 4 }).map((_, idx) => (
            <AppCard key={`sk-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="65%" height={15} />
              <SkeletonBox width="95%" height={12} />
              <SkeletonBox width="40%" height={11} />
            </AppCard>
          ))}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadNotifications(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="Không có thông báo nào"
              description={
                filterMode === 'UNREAD'
                  ? 'Bạn đã đọc toàn bộ thông báo quan trọng.'
                  : 'Bấm "Quét cảnh báo" để đồng bộ nhắc hạn công nợ và nghĩa vụ pháp lý.'
              }
            />
          }
          renderItem={({ item }) => {
            const iconMeta = getNotificationIcon(item.notificationType);
            return (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => void handlePressItem(item)}
              >
                <AppCard
                  style={[styles.itemCard, !item.isRead && styles.itemCardUnread]}
                >
                  <View style={styles.itemRow}>
                    <View style={[styles.itemIcon, { backgroundColor: iconMeta.bg }]}>
                      <Ionicons name={iconMeta.name} size={18} color={iconMeta.color} />
                    </View>
                    <View style={styles.itemBody}>
                      <View style={styles.itemTitleRow}>
                        <Text style={styles.itemTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        {!item.isRead && <View style={styles.unreadDot} />}
                      </View>
                      {Boolean(item.content) && (
                        <Text style={styles.itemDesc} numberOfLines={3}>
                          {item.content}
                        </Text>
                      )}
                      <View style={styles.itemFoot}>
                        <Text style={styles.itemTime}>{formatVnDateTime(item.createdAt)}</Text>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => handleDeleteItem(item)}
                          hitSlop={8}
                        >
                          <Ionicons name="trash-outline" size={15} color={COLORS.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </AppCard>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  toolbar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  filterRow: { flexDirection: 'row', gap: SPACING.sm },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryAccent,
  },
  filterText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  filterTextActive: { color: COLORS.primary },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  smallBtn: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 12 },
  listContent: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: 32 },
  itemCard: { padding: SPACING.md },
  itemCardUnread: {
    backgroundColor: '#F3FAF6',
    borderColor: COLORS.primaryBorder,
  },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: { flex: 1, gap: 4 },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { flex: 1, fontSize: FONT_SIZE.md, fontWeight: '700', color: COLORS.textPrimary },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryAccent,
    marginTop: 5,
  },
  itemDesc: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, lineHeight: 19 },
  itemFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  itemTime: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
});
