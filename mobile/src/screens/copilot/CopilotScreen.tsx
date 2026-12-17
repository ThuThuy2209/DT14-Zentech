// src/screens/copilot/CopilotScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader, SkeletonBox } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { getOverviewReport, getBankAccounts } from '../../services/dashboardService';
import { getExpenseStatistics } from '../../services/financeService';
import { getReceivableSummary } from '../../services/receivableService';
import { previewTaxDeclaration } from '../../services/taxService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { getCurrentQuarter } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
}

interface LiveSnapshot {
  bankBalance: number;
  totalRevenue: number;
  totalExpenses: number;
  overdueDebt: number;
  overdueCount: number;
  pendingApprovals: number;
  vatPayable: number;
  vatCarriedForward: number;
  inputVat: number;
  periodName: string;
}

const QUICK_PROMPTS = [
  'Tóm tắt dòng tiền & tài chính',
  'Kiểm tra công nợ quá hạn',
  'Ước tính thuế GTGT quý này',
  'Tổng chi phí năm nay',
];

const getTimeLabel = (): string => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const CopilotScreen: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user, company } = useAuth();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = getCurrentQuarter(now);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [snapshot, setSnapshot] = useState<LiveSnapshot>({
    bankBalance: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    overdueDebt: 0,
    overdueCount: 0,
    pendingApprovals: 0,
    vatPayable: 0,
    vatCarriedForward: 0,
    inputVat: 0,
    periodName: `Quý ${currentQuarter}/${currentYear}`,
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState<string>('');

  const loadSnapshot = useCallback(async () => {
    setIsLoading(true);
    try {
      const [ovRes, bankRes, expRes, recRes, taxRes] = await Promise.all([
        getOverviewReport(),
        getBankAccounts(),
        getExpenseStatistics(currentYear),
        getReceivableSummary(),
        previewTaxDeclaration({
          periodType: 'QUARTER',
          periodValue: currentQuarter,
          year: currentYear,
        }),
      ]);

      const bankBalance =
        bankRes.success && bankRes.data
          ? (bankRes.data.items || []).reduce((s, a) => s + (Number(a.currentBalance) || 0), 0)
          : 0;

      const next: LiveSnapshot = {
        bankBalance,
        totalRevenue: ovRes.success && ovRes.data ? ovRes.data.financial.totalRevenue : 0,
        totalExpenses: expRes.success && expRes.data ? expRes.data.totalAmount : 0,
        overdueDebt: recRes.success && recRes.data ? recRes.data.totalOverdue : 0,
        overdueCount: recRes.success && recRes.data ? recRes.data.counts.overdueCount : 0,
        pendingApprovals: ovRes.success && ovRes.data ? ovRes.data.system.pendingApprovals : 0,
        vatPayable: taxRes.success && taxRes.data ? taxRes.data.indicators.item40_taxPayable : 0,
        vatCarriedForward:
          taxRes.success && taxRes.data ? taxRes.data.indicators.item43_taxCarriedForward : 0,
        inputVat:
          taxRes.success && taxRes.data ? taxRes.data.indicators.item25_deductibleInputTax : 0,
        periodName:
          taxRes.success && taxRes.data
            ? taxRes.data.periodName
            : `Quý ${currentQuarter}/${currentYear}`,
      };
      setSnapshot(next);

      const bossName = user?.fullName || company?.representative || 'Anh Minh';
      setMessages([
        {
          id: 'welcome',
          sender: 'ai',
          time: getTimeLabel(),
          text:
            `Xin chào ${bossName}. Em đã đồng bộ số liệu sổ sách mới nhất của ${company?.companyName || 'doanh nghiệp'}:\n\n` +
            `• Dòng tiền khả dụng: ${formatVND(next.bankBalance)}\n` +
            `• Công nợ quá hạn: ${next.overdueCount} khoản (${formatVND(next.overdueDebt)})\n` +
            `• Hồ sơ chờ duyệt: ${next.pendingApprovals} yêu cầu\n` +
            `• Thuế GTGT (${next.periodName}): ${
              next.vatPayable > 0
                ? `Phải nộp ${formatVND(next.vatPayable)}`
                : `Khấu trừ chuyển kỳ sau ${formatVND(next.vatCarriedForward)}`
            }\n\nAnh muốn tra cứu mục nào chi tiết hơn?`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [company?.companyName, company?.representative, currentQuarter, currentYear, user?.fullName]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const buildReply = (question: string): string => {
    const q = question.toLowerCase();
    if (q.includes('thuế') || q.includes('gtgt') || q.includes('vat')) {
      return (
        `Ước tính thuế GTGT ${snapshot.periodName} theo hóa đơn hợp lệ hiện có:\n` +
        `• Thuế đầu vào được khấu trừ [25]: ${formatVND(snapshot.inputVat)}\n` +
        `• Thuế phải nộp [40]: ${formatVND(snapshot.vatPayable)}\n` +
        `• Khấu trừ chuyển kỳ sau [43]: ${formatVND(snapshot.vatCarriedForward)}`
      );
    }
    if (q.includes('nợ') || q.includes('quá hạn') || q.includes('nhắc')) {
      return snapshot.overdueCount > 0
        ? `Hiện có ${snapshot.overdueCount} khoản công nợ quá hạn với tổng dư nợ ${formatVND(snapshot.overdueDebt)}. Anh có thể vào mục "Công nợ & Nhắc nợ" để tạo và gửi email nhắc nợ ngay.`
        : 'Tuyệt vời! Hiện tại doanh nghiệp không có khoản công nợ nào quá hạn thanh toán.';
    }
    if (q.includes('chi phí') || q.includes('chi tiêu')) {
      return `Tổng chi phí vận hành đã ghi nhận trong năm ${currentYear} là ${formatVND(snapshot.totalExpenses)}. Số dư ngân hàng khả dụng hiện tại đạt ${formatVND(snapshot.bankBalance)}.`;
    }
    return (
      `Báo cáo nhanh sổ sách hiện tại:\n` +
      `• Số dư ngân hàng: ${formatVND(snapshot.bankBalance)}\n` +
      `• Doanh thu bán ra: ${formatVND(snapshot.totalRevenue)}\n` +
      `• Chi phí năm ${currentYear}: ${formatVND(snapshot.totalExpenses)}\n` +
      `• Chờ phê duyệt: ${snapshot.pendingApprovals} hồ sơ.`
    );
  };

  const handleSend = (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text) return;
    const nowTime = getTimeLabel();
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, sender: 'user', text, time: nowTime };
    const aiMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'ai',
      text: buildReply(text),
      time: nowTime,
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Trợ lý OPC SmartOffice"
        subtitle={isLoading ? 'Đang đồng bộ số liệu sổ sách...' : 'Đã đồng bộ dữ liệu thời gian thực'}
        onPressBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messagesWrap}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {isLoading ? (
            <View style={styles.aiBubble}>
              <SkeletonBox width="70%" height={14} />
              <SkeletonBox width="95%" height={14} style={{ marginTop: 8 }} />
              <SkeletonBox width="80%" height={14} style={{ marginTop: 8 }} />
            </View>
          ) : (
            messages.map((msg) => (
              <View
                key={msg.id}
                style={[styles.msgRow, msg.sender === 'user' ? styles.msgRowUser : styles.msgRowAi]}
              >
                <View style={msg.sender === 'user' ? styles.userBubble : styles.aiBubble}>
                  <Text
                    style={msg.sender === 'user' ? styles.userText : styles.aiText}
                  >
                    {msg.text}
                  </Text>
                  <Text
                    style={msg.sender === 'user' ? styles.userTime : styles.aiTime}
                  >
                    {msg.time}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Gợi ý nhanh + Khung nhập câu hỏi */}
        <View style={[styles.composerWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptsRow}
          >
            {QUICK_PROMPTS.map((p) => (
              <TouchableOpacity
                key={p}
                activeOpacity={0.8}
                onPress={() => handleSend(p)}
                style={styles.promptChip}
              >
                <Text style={styles.promptText}>{p}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Hỏi về dòng tiền, công nợ, thuế GTGT..."
              placeholderTextColor={COLORS.textMuted}
              returnKeyType="send"
              onSubmitEditing={() => handleSend()}
              style={styles.textInput}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!input.trim()}
              onPress={() => handleSend()}
              style={[styles.sendBtn, !input.trim() && { opacity: 0.5 }]}
            >
              <Ionicons name="send" size={16} color={COLORS.textInverse} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  messagesWrap: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 20 },
  msgRow: { flexDirection: 'row' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAi: { justifyContent: 'flex-start' },
  userBubble: {
    maxWidth: '84%',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  aiBubble: {
    maxWidth: '90%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  userText: { fontSize: FONT_SIZE.sm, color: COLORS.textInverse, lineHeight: 20 },
  aiText: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, lineHeight: 21 },
  userTime: { fontSize: 10, color: 'rgba(255,255,255,0.75)', marginTop: 6, textAlign: 'right' },
  aiTime: { fontSize: 10, color: COLORS.textMuted, marginTop: 6 },
  composerWrap: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  promptsRow: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
  promptChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  promptText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.primary },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textInput: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.lg,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
