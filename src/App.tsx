import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { Drawer } from 'antd6';
import { Menu } from 'lucide-react';
import React, { useCallback, useRef, useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import { useIsMobileLayout } from './hooks/useIsMobileLayout';
import { useViewportHeight } from './hooks/useViewportHeight';
import type { ConversationSummary } from './types';
import layoutStyles from './ui/layout.module.less';
import SessionList from './ui/SessionList';

const AGENT_ID = 'chatbot-demo-agent';

const sessions: ConversationSummary[] = [
  {
    conversationId: 'conversation-a',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '项目进展讨论',
    creatorName: 'Marco',
    gmtModified: '2026-08-10T15:32:00+08:00',
  },
  {
    conversationId: 'conversation-b',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '发布问题跟进',
    creatorName: '前端同学',
    gmtModified: '2026-08-10T15:20:00+08:00',
  },
  {
    conversationId: 'conversation-c',
    agentId: AGENT_ID,
    deviceId: 'device-demo',
    title: '文档与附件确认',
    creatorName: 'Marco',
    gmtModified: '2026-08-10T14:48:00+08:00',
  },
];

const conversationClass = `${CLASS_PREFIX}-ai-conversation`;
const AGENT_NAME = 'AI Code Agent';
// Drawer 只使用抽屉外壳，内部由 SessionList 自己承载滚动与内边距。
const DRAWER_STYLES = {
  body: { padding: 0, display: 'flex', overflow: 'hidden' },
} as const;

function App() {
  const [selectedConversationId, setSelectedConversationId] =
    useState('conversation-a');
  const [senderValue, setSenderValue] = useState('');
  const [isSessionDrawerOpen, setIsSessionDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const isMobileLayout = useIsMobileLayout();
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  useViewportHeight();

  const selectedSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  /**
   * 选择会话后完成切换并关闭抽屉。
   *
   * 抽屉只是移动端的展示容器，切换逻辑与桌面端共用同一个状态。
   */
  const handleSelectConversation = useCallback((conversationId: string) => {
    setSelectedConversationId(conversationId);
    setIsSessionDrawerOpen(false);
  }, []);

  /**
   * 关闭会话抽屉，供遮罩、关闭按钮和 Escape 共用。
   */
  const handleCloseSessionDrawer = useCallback(() => {
    setIsSessionDrawerOpen(false);
  }, []);

  function handleSend(value: string) {
    const text = value.trim();
    if (!text) return;
    const message: IMessageItem = {
      msgId: `local-${Date.now()}`,
      turnId: `local-turn-${Date.now()}`,
      timestamp: Date.now(),
      role: MessageItemRole.User,
      sender: { name: 'Marco' },
      content: text,
    };
    setMessages((current) => [...current, message]);
    setSenderValue('');
    // 主动发送消息是明确的“回到最新”意图，此处显式贴底并恢复自动跟随。
    messageListRef.current?.scrollToBottom();
  }

  const sessionListNode = (
    <SessionList
      sessions={sessions}
      loading={false}
      loaded
      agentId={AGENT_ID}
      selectedConversationId={selectedConversationId}
      onSelect={handleSelectConversation}
      onCreate={() => undefined}
      creating={false}
      ready
    />
  );

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        {/* 桌面端保持原有两栏布局；移动端同一个组件改由 Drawer 承载。 */}
        {isMobileLayout ? null : sessionListNode}
        <div className={layoutStyles.conversationWrap}>
          <header className={layoutStyles.mobileTopbar}>
            <button
              type="button"
              className={layoutStyles.mobileTopbarButton}
              aria-label="打开会话列表"
              aria-expanded={isSessionDrawerOpen}
              onClick={() => setIsSessionDrawerOpen(true)}
            >
              <Menu aria-hidden="true" />
            </button>
            <div className={layoutStyles.mobileTopbarHeading}>
              <strong>{selectedSession?.title || '新会话'}</strong>
              <span className={layoutStyles.mobileTopbarPresence}>
                {AGENT_NAME}
                {streaming ? ' · 运行中' : ''}
              </span>
            </div>
          </header>
          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
            <MessageList
              ref={messageListRef}
              className={`${conversationClass}__message-list`}
              data={messages}
              agentName={AGENT_NAME}
              loading={loading}
              showAiTyping={streaming}
              sessionKey={selectedConversationId}
            />
            <ChatSender
              className={`${conversationClass}__sender`}
              value={senderValue}
              onChange={setSenderValue}
              onSend={handleSend}
              placeholder="请输入..."
            />
          </section>
        </div>
      </div>
      {/* 抽屉仅在移动端挂载，避免桌面端多出一份隐藏的会话列表。 */}
      {isMobileLayout ? (
        <Drawer
          open={isSessionDrawerOpen}
          placement="left"
          size={326}
          title="会话列表"
          rootClassName={layoutStyles.sessionDrawer}
          styles={DRAWER_STYLES}
          onClose={handleCloseSessionDrawer}
          closable={{ 'aria-label': '关闭会话列表' }}
          // 遮罩点击与 Escape 由 Drawer 默认行为处理，统一走 onClose。
          maskClosable
          keyboard
        >
          {sessionListNode}
        </Drawer>
      ) : null}
    </main>
  );
}

export default App;
