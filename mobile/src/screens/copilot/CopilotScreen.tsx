// src/screens/copilot/CopilotScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import {
  AppButton,
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import {
  chatWithAiAssistant,
  clearAiChatHistory,
  deleteAiInteraction,
  getAiInteractions,
  type AiChatContextType,
  type AiInteractionItem,
  type ChatHistoryItem,
} from '../../services/aiAssistantService';
import { getBankAccounts, getOverviewReport } from '../../services/dashboardService';
import { getExpenseStatistics } from '../../services/financeService';
import { getReceivableSummary } from '../../services/receivableService';
import { previewTaxDeclaration } from '../../services/taxService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDateTime, getCurrentQuarter } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  source?: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  sourceReference?: string | null;
  disclaimer?: string | null;
}

const CONTEXT_OPTIONS: { value: AiChatContextType; label: string }[] = [
  { value: 'GENERAL', label: 'Tổng quát' },
  { value: 'LEGAL_TAX', label: 'Pháp lý & Thuế' },
  { value: 'ACCOUNTING', label: 'Kế toán TT133' },
  { value: 'DEBT', label: 'Công nợ' },
  { value: 'INVOICE', label: 'Hóa đơn' },
];

const CONTEXT_LABELS: Record<string, string> = {
  GENERAL: 'Tổng quát',
  LEGAL_TAX: 'Pháp lý & Thuế',
  ACCOUNTING: 'Kế toán TT133',
  DEBT: 'Công nợ',
  INVOICE: 'Hóa đơn',
};

const QUICK_PROMPTS = [
  'Báo cáo dòng tiền & chi phí',
  'Kiểm tra công nợ quá hạn',
  'Ước tính thuế GTGT quý này',
  'Hóa đơn đầu vào cần rà soát',
];

const formatTimeLabel = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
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
  const [isSending, setIsSending] = useState<boolean>(false);
  const [contextType, setContextType] = useState<AiChatContextType>('GENERAL');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState<string>('');

  // History Modal State
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [historyItems, setHistoryItems] = useState<AiInteractionItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [deletingHistoryId, setDeletingHistoryId] = useState<number | null>(null);
  const [isClearingAll, setIsClearingAll] = useState<boolean>(false);

  const buildWelcomeMessage = useCallback(
    (summary?: {
      bankBalance: number;
      overdueDebt: number;
      overdueCount: number;
      pendingApprovals: number;
      vatPayable: number;
      vatCarriedForward: number;
      periodName: string;
    }): ChatMessage => {
      const bossName = company?.representative || user?.fullName || 'Nguyễn Văn Minh';
      if (!summary) {
        return {
          id: 'welcome',
          sender: 'ai',
          time: formatTimeLabel(),
          text: `Xin chào ${bossName}. Em là Trợ lý OPC SmartOffice sẵn sàng giải đáp số liệu tài chính, hóa đơn, công nợ và pháp lý thuế TT133.`,
        };
      }
      return {
        id: 'welcome',
        sender: 'ai',
        time: formatTimeLabel(),
        text:
          `Xin chào ${bossName}. Em đã đồng bộ số liệu sổ sách mới nhất của ${company?.companyName || 'doanh nghiệp'}:\n\n` +
          `• Dòng tiền khả dụng: ${formatVND(summary.bankBalance)}\n` +
          `• Công nợ quá hạn: ${summary.overdueCount} khoản (${formatVND(summary.overdueDebt)})\n` +
          `• Hồ sơ chờ duyệt: ${summary.pendingApprovals} yêu cầu\n` +
          `• Thuế GTGT (${summary.periodName}): ${
            summary.vatPayable > 0
              ? `Phải nộp ${formatVND(summary.vatPayable)}`
              : `Khấu trừ chuyển kỳ sau ${formatVND(summary.vatCarriedForward)}`
          }\n\nAnh muốn tra cứu hoặc hỏi đáp nội dung nào?`,
      };
    },
    [company?.companyName, company?.representative, user?.fullName]
  );

  const loadSnapshot = useCallback(async () => {
    setIsLoading(true);
    try {
      const [ovRes, bankRes, , recRes, taxRes] = await Promise.all([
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
          ? (bankRes.data.items || []).reduce(
              (s, a) => s + (Number(a.currentBalance) || 0),
              0
            )
          : 0;

      const summary = {
        bankBalance,
        overdueDebt: recRes.success && recRes.data ? recRes.data.totalOverdue : 0,
        overdueCount: recRes.success && recRes.data ? recRes.data.counts.overdueCount : 0,
        pendingApprovals: ovRes.success && ovRes.data ? ovRes.data.system.pendingApprovals : 0,
        vatPayable: taxRes.success && taxRes.data ? taxRes.data.indicators.item40_taxPayable : 0,
        vatCarriedForward:
          taxRes.success && taxRes.data ? taxRes.data.indicators.item43_taxCarriedForward : 0,
        periodName:
          taxRes.success && taxRes.data
            ? taxRes.data.periodName
            : `Quý ${currentQuarter}/${currentYear}`,
      };

      setMessages([buildWelcomeMessage(summary)]);
    } finally {
      setIsLoading(false);
    }
  }, [buildWelcomeMessage, currentQuarter, currentYear]);

  const loadInteractions = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await getAiInteractions({ page: 1, limit: 30 });
      if (res.success && res.data?.items) {
        setHistoryItems(
          res.data.items.filter((it) => it.interactionType !== 'WEEKLY_SUMMARY')
        );
      }
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
    void loadInteractions();
  }, [loadSnapshot, loadInteractions]);

  const handleSend = async (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text || isSending) return;

    if (text.length < 2) {
      Alert.alert('Câu hỏi quá ngắn', 'Vui lòng nhập tối thiểu 2 ký tự.');
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      time: formatTimeLabel(),
    };

    const historyPayload: ChatHistoryItem[] = messages
      .filter((m) => m.id !== 'welcome' && m.text.trim().length > 0)
      .slice(-16)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        content: m.text.trim(),
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!preset) setInput('');
    setIsSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const res = await chatWithAiAssistant({
        message: text,
        history: historyPayload,
        contextType,
      });

      if (res.success && res.data) {
        const aiMsg: ChatMessage = {
          id: `a-${res.data.interactionId || Date.now()}`,
          sender: 'ai',
          text: res.data.reply,
          time: formatTimeLabel(res.data.createdAt),
          source: res.data.source,
          sourceReference: res.data.sourceReference,
          disclaimer: res.data.disclaimer,
        };
        setMessages((prev) => [...prev, aiMsg]);
        void loadInteractions();
      } else {
        const errMsg = res.message || 'Không thể kết nối Trợ lý AI lúc này.';
        setMessages((prev) => [
          ...prev,
          {
            id: `a-err-${Date.now()}`,
            sender: 'ai',
            text: `Xin lỗi, chưa thể xử lý câu hỏi này (${errMsg}). Vui lòng thử lại sau.`,
            time: formatTimeLabel(),
          },
        ]);
      }
    } finally {
      setIsSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const handleLoadHistoryItem = (item: AiInteractionItem) => {
    const t = formatTimeLabel(item.createdAt);
    setMessages([
      {
        id: `hist-u-${item.id}`,
        sender: 'user',
        text: item.inputContent,
        time: t,
      },
      {
        id: `hist-a-${item.id}`,
        sender: 'ai',
        text: item.outputContent,
        time: t,
        sourceReference: item.sourceReference,
      },
    ]);
    setHistoryOpen(false);
  };

  const handleDeleteHistoryItem = (item: AiInteractionItem) => {
    Alert.alert('Xóa câu hỏi đã lưu?', 'Xóa phiên hỏi đáp này khỏi lịch sử hệ thống?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setDeletingHistoryId(item.id);
          try {
            const res = await deleteAiInteraction(item.id);
            if (res.success) {
              setHistoryItems((prev) => prev.filter((x) => x.id !== item.id));
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể xóa mục lịch sử này.');
            }
          } finally {
            setDeletingHistoryId(null);
          }
        },
      },
    ]);
  };

  const handleClearAllHistory = () => {
    Alert.alert(
      'Xóa toàn bộ lịch sử AI?',
      'Toàn bộ lịch sử hỏi đáp Trợ lý OPC đã lưu sẽ bị xóa.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa tất cả',
          style: 'destructive',
          onPress: async () => {
            setIsClearingAll(true);
            try {
              const res = await clearAiChatHistory();
              if (res.success) {
                setHistoryItems([]);
                setMessages([buildWelcomeMessage()]);
                Alert.alert('Hoàn tất', 'Đã xóa toàn bộ lịch sử hội thoại AI.');
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể xóa lịch sử.');
              }
            } finally {
              setIsClearingAll(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Trợ lý OPC"
        subtitle={isLoading ? 'Đang đồng bộ...' : 'AI Sổ sách & Pháp lý'}
        showAssistant={false}
        onPressBack={() => navigation.goBack()}
        rightSlot={
          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => {
                setHistoryOpen(true);
                void loadInteractions();
              }}
              style={styles.headerIconBtn}
            >
              <Ionicons name="time-outline" size={18} color={COLORS.textInverse} />
              {historyItems.length > 0 && (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>
                    {historyItems.length > 99 ? '99+' : historyItems.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => setMessages([buildWelcomeMessage()])}
              style={styles.headerIconBtn}
            >
              <Ionicons name="add-circle-outline" size={19} color={COLORS.textInverse} />
            </TouchableOpacity>
          </View>
        }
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
                  <Text style={msg.sender === 'user' ? styles.userText : styles.aiText}>
                    {msg.text}
                  </Text>

                  {msg.sender === 'ai' && (msg.source || msg.sourceReference || msg.disclaimer) && (
                    <View style={styles.citationsWrap}>
                      <View style={styles.citationsRow}>
                        {msg.source && (
                          <StatusBadge
                            label={msg.source === 'AI_SERVICE' ? 'AI Gemini' : 'Dự phòng'}
                            tone={msg.source === 'AI_SERVICE' ? 'success' : 'warning'}
                          />
                        )}
                        {Boolean(msg.sourceReference) && (
                          <View style={styles.refPill}>
                            <Ionicons name="book-outline" size={11} color={COLORS.textSecondary} />
                            <Text style={styles.refText}>{msg.sourceReference}</Text>
                          </View>
                        )}
                      </View>
                      {Boolean(msg.disclaimer) && (
                        <Text style={styles.disclaimerText}>{msg.disclaimer}</Text>
                      )}
                    </View>
                  )}

                  <Text style={msg.sender === 'user' ? styles.userTime : styles.aiTime}>
                    {msg.time}
                  </Text>
                </View>
              </View>
            ))
          )}

          {isSending && (
            <View style={[styles.msgRow, styles.msgRowAi]}>
              <View style={[styles.aiBubble, styles.typingBubble]}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.typingText}>
                  Trợ lý OPC đang tra cứu sổ sách và tổng hợp...
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={[styles.composerWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptsRow}
          >
            {CONTEXT_OPTIONS.map((opt) => {
              const active = contextType === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.8}
                  disabled={isSending}
                  onPress={() => setContextType(opt.value)}
                  style={[styles.contextChip, active && styles.contextChipActive]}
                >
                  <Text style={[styles.contextChipText, active && styles.contextChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptsRow}
          >
            {QUICK_PROMPTS.map((p) => (
              <TouchableOpacity
                key={p}
                activeOpacity={0.8}
                disabled={isSending}
                onPress={() => void handleSend(p)}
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
              editable={!isSending}
              placeholder="Hỏi về dòng tiền, công nợ, thuế GTGT..."
              placeholderTextColor={COLORS.textMuted}
              returnKeyType="send"
              onSubmitEditing={() => void handleSend()}
              style={styles.textInput}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!input.trim() || isSending}
              onPress={() => void handleSend()}
              style={[styles.sendBtn, (!input.trim() || isSending) && { opacity: 0.5 }]}
            >
              {isSending ? (
                <ActivityIndicator size="small" color={COLORS.textInverse} />
              ) : (
                <Ionicons name="send" size={16} color={COLORS.textInverse} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <AppModal
        visible={historyOpen}
        title="Lịch sử hỏi đáp AI"
        subtitle={`${historyItems.length} cuộc hội thoại đã lưu trên hệ thống`}
        onClose={() => setHistoryOpen(false)}
        footer={
          <View style={styles.modalFooterRow}>
            {historyItems.length > 0 && (
              <AppButton
                title="Xóa tất cả"
                variant="danger"
                isLoading={isClearingAll}
                onPress={handleClearAllHistory}
                style={styles.flex}
              />
            )}
            <AppButton
              title="Đóng"
              variant="secondary"
              onPress={() => setHistoryOpen(false)}
              style={styles.flex}
            />
          </View>
        }
      >
        {isLoadingHistory ? (
          <View style={{ gap: 10 }}>
            <SkeletonBox width="100%" height={68} />
            <SkeletonBox width="100%" height={68} />
          </View>
        ) : historyItems.length === 0 ? (
          <EmptyState
            icon="chatbubbles-outline"
            title="Chưa có lịch sử hội thoại"
            description="Các câu hỏi bạn gửi cho Trợ lý OPC sẽ được lưu tại đây."
          />
        ) : (
          <View style={styles.historyList}>
            {historyItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.82}
                onPress={() => handleLoadHistoryItem(item)}
                style={styles.historyCard}
              >
                <View style={styles.historyTop}>
                  <StatusBadge
                    label={CONTEXT_LABELS[item.interactionType] || 'Tổng quát'}
                    tone="primary"
                  />
                  <Text style={styles.historyTime}>{formatVnDateTime(item.createdAt)}</Text>
                </View>

                <Text style={styles.historyQuestion} numberOfLines={2}>
                  {item.inputContent}
                </Text>
                <Text style={styles.historyAnswer} numberOfLines={2}>
                  {item.outputContent}
                </Text>

                <View style={styles.historyActions}>
                  <Text style={styles.historyOpenHint}>Chạm để mở lại</Text>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={deletingHistoryId === item.id}
                    onPress={() => handleDeleteHistoryItem(item)}
                    style={styles.historyDeleteBtn}
                  >
                    <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    <Text style={styles.historyDeleteText}>
                      {deletingHistoryId === item.id ? 'Đang xóa...' : 'Xóa'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.warning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadgeText: { fontSize: 9, fontWeight: '800', color: COLORS.textInverse },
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
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingText: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  userText: { fontSize: FONT_SIZE.sm, color: COLORS.textInverse, lineHeight: 20 },
  aiText: { fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, lineHeight: 21 },
  citationsWrap: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 5,
  },
  citationsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  refPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  refText: { fontSize: 10.5, color: COLORS.textSecondary, fontWeight: '600' },
  disclaimerText: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    lineHeight: 15,
  },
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
  contextChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  contextChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  contextChipText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  contextChipTextActive: {
    color: COLORS.textInverse,
  },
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
  modalFooterRow: { flexDirection: 'row', gap: 8 },
  historyList: { gap: SPACING.sm },
  historyCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyTime: { fontSize: 10.5, color: COLORS.textMuted },
  historyQuestion: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  historyAnswer: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  historyOpenHint: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  historyDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
  },
  historyDeleteText: { fontSize: 11, fontWeight: '700', color: COLORS.danger },
});
