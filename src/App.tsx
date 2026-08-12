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
import React, { useLayoutEffect, useRef, useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import { useIsMobile } from './hooks/useIsMobile';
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

function App() {
  const [selectedConversationId, setSelectedConversationId] =
    useState('conversation-a');
  const [senderValue, setSenderValue] = useState('');
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const isMobile = useIsMobile();
  const messageListRef = useRef<IMessageListRef>(null);
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );
  // 历史消息请求完成后统一定位到底部：首次进入与切换会话都会经历 loading 从 true 到 false。
  const previousLoadingRef = useRef(loading);

  useLayoutEffect(() => {
    const wasLoading = previousLoadingRef.current;
    previousLoadingRef.current = loading;

    if (wasLoading && !loading) {
      messageListRef.current?.scrollToBottom();
    }
  }, [loading]);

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
    // 发送是明确的看最新消息意图，主动回到底部并恢复自动跟随。
    messageListRef.current?.scrollToBottom();
  }

  function handleDrawerSelect(conversationId: string) {
    setSelectedConversationId(conversationId);
    setSessionDrawerOpen(false);
  }

  const selectedSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

  const sessionListProps = {
    sessions,
    loading: false,
    loaded: true,
    agentId: AGENT_ID,
    selectedConversationId,
    onCreate: () => undefined,
    creating: false,
    ready: true,
  } as const;

  return (
    <main className={styles.viewport} data-testid="eval-viewport">
      <div className={layoutStyles.root}>
        {!isMobile ? (
          <SessionList
            {...sessionListProps}
            onSelect={setSelectedConversationId}
          />
        ) : null}
        <div className={layoutStyles.conversationWrap}>
          {isMobile ? (
            <header className={styles.mobileTopbar}>
              <button
                type="button"
                className={styles.mobileTopbarButton}
                aria-label="打开会话列表"
                aria-haspopup="dialog"
                aria-expanded={sessionDrawerOpen}
                data-testid="session-drawer-open"
                onClick={() => setSessionDrawerOpen(true)}
              >
                <Menu size={21} aria-hidden="true" />
              </button>
              <div className={styles.mobileTopbarHeading}>
                <strong>{selectedSession?.title || '新会话'}</strong>
                <span className={styles.mobileTopbarPresence}>
                  {streaming
                    ? 'AI Code Agent · 正在输入'
                    : 'AI Code Agent'}
                </span>
              </div>
              <span
                className={styles.mobileTopbarSpacer}
                aria-hidden="true"
              />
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
              agentName="AI Code Agent"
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
        {isMobile ? (
          <Drawer
            open={sessionDrawerOpen}
            onClose={() => setSessionDrawerOpen(false)}
            placement="left"
            width="min(326px, 85vw)"
            closable={false}
            maskClosable
            keyboard
            className={styles.sessionDrawer}
            styles={{
              body: { padding: 0 },
              mask: {
                background: 'rgba(20, 22, 30, 0.28)',
                backdropFilter: 'blur(1px)',
              },
            }}
          >
            <div className={styles.drawerContent}>
              <div className={styles.drawerHeader}>
                <div className={styles.drawerTitle}>
                  <span className={styles.drawerAgentMark} aria-hidden="true">
                    AI
                  </span>
                  <span className={styles.drawerTitleText}>
                    <strong>AI Code Agent</strong>
                    <small>{sessions.length} 个会话</small>
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.drawerClose}
                  aria-label="关闭会话列表"
                  data-testid="session-drawer-close"
                  onClick={() => setSessionDrawerOpen(false)}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.drawerBody}>
                <SessionList
                  {...sessionListProps}
                  className={styles.drawerSessionList}
                  onSelect={handleDrawerSelect}
                />
              </div>
              <div className={styles.drawerFooter}>会话仅保存在当前设备</div>
            </div>
          </Drawer>
        ) : null}
      </div>
    </main>
  );
}

export default App;
