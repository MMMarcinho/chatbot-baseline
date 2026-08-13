import type { IMessageItem, IMessageListRef } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { Drawer } from 'antd';
import { Menu, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import { useIsMobile } from './hooks/useMediaQuery';
import { useVisualViewportHeight } from './hooks/useVisualViewportHeight';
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

function App() {
  const [selectedConversationId, setSelectedConversationId] =
    useState('conversation-a');
  const [senderValue, setSenderValue] = useState('');
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const messageListRef = useRef<IMessageListRef>(null);
  const isMobile = useIsMobile();

  // 软键盘弹出/收起时同步可见视口高度，保证输入区始终贴在可见区域底部。
  useVisualViewportHeight(isMobile);

  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const activeSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  // 回到桌面端断点时收起抽屉，避免遗留遮罩挡住两栏布局。
  useEffect(() => {
    if (!isMobile) {
      setSessionDrawerOpen(false);
    }
  }, [isMobile]);

  // Esc 关闭抽屉；与抽屉自身的键盘关闭互为兜底，重复触发不会产生副作用。
  useEffect(() => {
    if (!sessionDrawerOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSessionDrawerOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sessionDrawerOpen]);

  /** 选择会话后切换并收起抽屉，桌面端不受影响。 */
  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setSessionDrawerOpen(false);
  }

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
    // 主动发送是明确的“回到最新”意图，此处恢复跟随；
    // 其余新消息与流式 chunk 一律由消息列表内部的跟随意图决定是否贴底。
    messageListRef.current?.scrollToBottom();
  }

  // 桌面端与移动端共用同一个会话列表实现，仅切换展示形态。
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
      variant={isMobile ? 'drawer' : 'sidebar'}
    />
  );

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        {isMobile ? null : sessionListNode}
        <div className={layoutStyles.conversationWrap}>
          {isMobile ? (
            <header className={layoutStyles.mobileTopBar}>
              <button
                type="button"
                className={layoutStyles.mobileMenuButton}
                aria-label="打开会话列表"
                aria-expanded={sessionDrawerOpen}
                aria-haspopup="dialog"
                onClick={() => setSessionDrawerOpen(true)}
              >
                <Menu size={20} aria-hidden="true" />
              </button>
              <div className={layoutStyles.mobileTopBarTitle}>
                <strong title={activeSession?.title}>
                  {activeSession?.title ?? AGENT_NAME}
                </strong>
                <span>{AGENT_NAME}</span>
              </div>
            </header>
          ) : null}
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
              conversationId={selectedConversationId}
              agentName={AGENT_NAME}
              loading={loading}
              showAiTyping={streaming}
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
      {isMobile ? (
        <Drawer
          open={sessionDrawerOpen}
          onClose={() => setSessionDrawerOpen(false)}
          placement="left"
          width="min(326px, 86vw)"
          closable={false}
          keyboard
          maskClosable
          rootClassName={layoutStyles.sessionDrawer}
          styles={{ body: { padding: 0, display: 'flex' } }}
          aria-label="会话列表"
        >
          <div className={layoutStyles.sessionDrawerInner}>
            <div className={layoutStyles.sessionDrawerHeader}>
              <span className={layoutStyles.sessionDrawerMark}>AI</span>
              <div className={layoutStyles.sessionDrawerHeading}>
                <strong>{AGENT_NAME}</strong>
                <span>{sessions.length} 个会话 · 设备已连接</span>
              </div>
              <button
                type="button"
                className={layoutStyles.sessionDrawerClose}
                aria-label="关闭会话列表"
                onClick={() => setSessionDrawerOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {sessionListNode}
          </div>
        </Drawer>
      ) : null}
    </main>
  );
}

export default App;
