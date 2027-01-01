// src/navigation/RootNavigator.tsx
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo, OpcAssistantButton } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgeContext';
import { ApprovalsScreen } from '../screens/approvals/ApprovalsScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { BusinessHubScreen } from '../screens/business/BusinessHubScreen';
import { InvoiceCaptureScreen } from '../screens/capture/InvoiceCaptureScreen';
import { CopilotScreen } from '../screens/copilot/CopilotScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { DebtRemindersScreen } from '../screens/debt/DebtRemindersScreen';
import { DocumentsScreen } from '../screens/documents/DocumentsScreen';
import { EmailsScreen } from '../screens/emails/EmailsScreen';
import { FinanceScreen } from '../screens/finance/FinanceScreen';
import { InvoicesScreen } from '../screens/invoices/InvoicesScreen';
import { ActivityLogsScreen } from '../screens/activity-logs/ActivityLogsScreen';
import { MenuScreen } from '../screens/menu/MenuScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { TaxCalendarScreen } from '../screens/tax/TaxCalendarScreen';
import { COLORS } from '../theme/colors';
import { FONT_SIZE, RADIUS, SHADOW } from '../theme/tokens';

export type AuthStackParamList = {
  Login: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Invoices: undefined;
  Capture: undefined;
  Approvals: undefined;
  Menu: undefined;
};

export type MainStackParamList = {
  MainTabs: undefined;
  Notifications: undefined;
  Reports: undefined;
  DebtReminders: undefined;
  Finance: { initialTab?: 'ledger' | 'reconcile' | 'bank' } | undefined;
  TaxCalendar: undefined;
  Gemini: undefined;
  BusinessHub: undefined;
  Documents: undefined;
  Emails: undefined;
  ActivityLogs: undefined;
  Settings: undefined;
  Profile: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const MainTabs: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { pendingApprovals } = useBadges();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <View style={styles.tabsWrap}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textMuted,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
            marginBottom: 2,
          },
          tabBarStyle: {
            backgroundColor: COLORS.surface,
            borderTopColor: COLORS.border,
            borderTopWidth: 1,
            height: 58 + bottomPad,
            paddingTop: 6,
            paddingBottom: bottomPad,
            ...SHADOW.bar,
          },
        }}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{
            tabBarLabel: 'Tổng quan',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size - 2} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Invoices"
          component={InvoicesScreen}
          options={{
            tabBarLabel: 'Hóa đơn',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'receipt' : 'receipt-outline'}
                size={size - 2}
                color={color}
              />
            ),
          }}
        />
        <Tab.Screen
          name="Capture"
          component={InvoiceCaptureScreen}
          options={{
            tabBarLabel: 'Chụp HĐ',
            tabBarIcon: ({ focused }) => (
              <View style={[styles.captureBtn, focused && styles.captureBtnActive]}>
                <Ionicons name="camera" size={20} color={COLORS.textInverse} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="Approvals"
          component={ApprovalsScreen}
          options={{
            tabBarLabel: 'Phê duyệt',
            tabBarBadge: pendingApprovals > 0 ? pendingApprovals : undefined,
            tabBarBadgeStyle: {
              backgroundColor: COLORS.danger,
              color: COLORS.textInverse,
              fontSize: 10,
              fontWeight: '800',
            },
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'checkmark-done-circle' : 'checkmark-done-circle-outline'}
                size={size - 1}
                color={color}
              />
            ),
          }}
        />
        <Tab.Screen
          name="Menu"
          component={MenuScreen}
          options={{
            tabBarLabel: 'Thêm',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'menu' : 'menu-outline'} size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>

      <View style={[styles.floatingAssistant, { bottom: 58 + bottomPad + 14 }]}>
        <OpcAssistantButton />
      </View>
    </View>
  );
};

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <View style={styles.splash}>
        <BrandLogo variant="dark" subtitle="Đang khôi phục phiên làm việc..." />
        <ActivityIndicator
          size="large"
          color={COLORS.textInverse}
          style={styles.splashSpinner}
        />
        <Text style={styles.splashHint}>OPC SmartOffice Mobile</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <MainStack.Navigator screenOptions={{ headerShown: false }}>
          <MainStack.Screen name="MainTabs" component={MainTabs} />
          <MainStack.Screen name="Notifications" component={NotificationsScreen} />
          <MainStack.Screen name="Reports" component={ReportsScreen} />
          <MainStack.Screen name="DebtReminders" component={DebtRemindersScreen} />
          <MainStack.Screen name="Finance" component={FinanceScreen} />
          <MainStack.Screen name="TaxCalendar" component={TaxCalendarScreen} />
          <MainStack.Screen name="Gemini" component={CopilotScreen} />
          <MainStack.Screen name="BusinessHub" component={BusinessHubScreen} />
          <MainStack.Screen name="Documents" component={DocumentsScreen} />
          <MainStack.Screen name="Emails" component={EmailsScreen} />
          <MainStack.Screen name="ActivityLogs" component={ActivityLogsScreen} />
          <MainStack.Screen name="Settings" component={SettingsScreen} />
          <MainStack.Screen name="Profile" component={ProfileScreen} />
        </MainStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashSpinner: {
    marginTop: 24,
  },
  splashHint: {
    marginTop: 12,
    fontSize: FONT_SIZE.xs,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '600',
  },
  captureBtn: {
    width: 40,
    height: 32,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureBtnActive: {
    backgroundColor: COLORS.primaryAccent,
  },
  tabsWrap: {
    flex: 1,
  },
  floatingAssistant: {
    position: 'absolute',
    right: 16,
    zIndex: 20,
  },
});
