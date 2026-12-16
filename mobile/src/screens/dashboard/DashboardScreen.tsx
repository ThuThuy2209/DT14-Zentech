// src/screens/dashboard/DashboardScreen.tsx
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppCard, ScreenHeader } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import type { MainTabParamList } from '../../navigation/RootNavigator';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getCurrentQuarter } from '../../utils/dateVn';

type TabNav = BottomTabNavigationProp<MainTabParamList, 'Dashboard'>;

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<TabNav>();
  const { user, company, refreshSession } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const now = new Date();
  const periodLabel = `Quý ${getCurrentQuarter(now)}/${now.getFullYear()}`;
  const displayName = user?.fullName || user?.username || 'Anh Minh';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshSession();
    } finally {
      setRefreshing(false);
    }
  };

  const quickActions: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    target: keyof MainTabParamList;
    color: string;
    bg: string;
  }[] = [
    {
      label: 'Chụp hóa đơn',
      icon: 'camera-outline',
      target: 'Capture',
      color: COLORS.primary,
      bg: COLORS.primarySoft,
    },
    {
      label: 'Phê duyệt',
      icon: 'checkmark-done-outline',
      target: 'Approvals',
      color: COLORS.warning,
      bg: COLORS.warningBg,
    },
    {
      label: 'Hóa đơn',
      icon: 'receipt-outline',
      target: 'Invoices',
      color: COLORS.info,
      bg: COLORS.infoBg,
    },
    {
      label: 'Danh mục',
      icon: 'grid-outline',
      target: 'Menu',
      color: COLORS.textSecondary,
      bg: COLORS.surfaceMuted,
    },
  ];

  return (
    <View style={styles.root}>
      <ScreenHeader
        showBrand
        subtitle={company?.companyName || 'Minh Software (OPC)'}
        onPressAvatar={() => navigation.navigate('Menu')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <AppCard style={styles.welcomeCard}>
          <View style={styles.welcomeTop}>
            <View style={styles.flex}>
              <Text style={styles.greeting}>Xin chào, {displayName}</Text>
              <Text style={styles.companyName} numberOfLines={2}>
                {company?.companyName || 'Công ty TNHH Một thành viên Minh Software'}
              </Text>
            </View>
            <View style={styles.periodPill}>
              <Text style={styles.periodText}>{periodLabel}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="business-outline" size={14} color={COLORS.primary} />
            <Text style={styles.metaText}>
              MST: {company?.taxCode || '0319002001'} • Phiên đăng nhập đã xác thực
            </Text>
          </View>
        </AppCard>

        <Text style={styles.sectionTitle}>Thao tác nhanh</Text>
        <View style={styles.actionsGrid}>
          {quickActions.map((act) => (
            <TouchableOpacity
              key={act.label}
              activeOpacity={0.8}
              onPress={() => navigation.navigate(act.target)}
              style={styles.actionTile}
            >
              <View style={[styles.actionIconBox, { backgroundColor: act.bg }]}>
                <Ionicons name={act.icon} size={20} color={act.color} />
              </View>
              <Text style={styles.actionLabel}>{act.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <AppCard style={styles.stageCard}>
          <View style={styles.stageHeader}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.primaryAccent} />
            <Text style={styles.stageTitle}>Nền tảng Mobile Giai đoạn 1 đã sẵn sàng</Text>
          </View>
          <Text style={styles.stageDesc}>
            Tài khoản, phiên đăng nhập JWT và thông tin doanh nghiệp đã kết nối thành công. Giai
            đoạn 2 sẽ nối trực tiếp 4 thẻ KPI dòng tiền, thông báo và trung tâm phê duyệt ngay trên
            màn hình này.
          </Text>
        </AppCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  welcomeCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  welcomeTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  greeting: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  companyName: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  periodPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  periodText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metaText: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  actionTile: {
    width: '47.5%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  stageCard: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  stageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  stageTitle: {
    fontSize: FONT_SIZE.md,
    fontWeight: '700',
    color: COLORS.primary,
  },
  stageDesc: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});
