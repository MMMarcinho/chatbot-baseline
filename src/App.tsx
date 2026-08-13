import type { IMessageItem } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { Drawer } from 'antd6';
import { Menu, X } from 'lucide-react';
import React, { useState } from 'react';
import styles from './App.module.less';
import { useConversationRuntime } from './eval/useConversationRuntime';
import type { ConversationSummary } from './types';
import layoutStyles from './ui/layout.module.less';
import SessionList from './ui/SessionList';

const AGENT_ID = 'chatbot-demo-agent';
const AGENT_NAME = 'AI Code Agent';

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [senderValue, setSenderValue] = useState('');
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  const selectedSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );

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
  }

  // 点击会话后切换并在移动端自动关闭抽屉，复用桌面端与抽屉中的同一份切换逻辑。
  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setDrawerOpen(false);
  }

  const renderSessionList = (className?: string) => (
    <SessionList
      className={className}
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
        {/* 桌面端常驻会话列表，移动端(≤768px)隐藏。 */}
        <div className={layoutStyles.sidebar}>{renderSessionList()}</div>
        <div className={layoutStyles.conversationWrap}>
          {/* 移动端顶部导航栏，桌面端隐藏。 */}
          <header className={layoutStyles.mobileTopBar}>
            <button
              type="button"
              className={layoutStyles.menuButton}
              onClick={() => setDrawerOpen(true)}
              aria-label="打开会话列表"
            >
              <Menu aria-hidden="true" />
            </button>
            <div className={layoutStyles.conversationHeading}>
              <strong>{selectedSession?.title || '新会话'}</strong>
              <span className={layoutStyles.presence}>
                <i aria-hidden="true" />
                {AGENT_NAME} · 运行中
              </span>
            </div>
            <span className={layoutStyles.topBarSpacer} aria-hidden="true" />
          </header>
          <div className={layoutStyles.conversationBody}>
            <section
              className={conversationClass}
              data-testid="conversation"
              data-conversation-id={selectedConversationId}
              data-loading={loading ? 'true' : 'false'}
            >
              <MessageList
                key={selectedConversationId}
                className={`${conversationClass}__message-list`}
                data={messages}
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
      </div>
      {/* 移动端会话列表抽屉，复用与桌面端相同的 SessionList 组件。 */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        width="min(320px, 84vw)"
        closable={false}
        styles={{ body: { padding: 0, overflow: 'hidden' } }}
      >
        <div className={layoutStyles.drawerContent}>
          <div className={layoutStyles.drawerHeader}>
            <div className={layoutStyles.drawerTitle}>
              <span className={layoutStyles.agentMark} aria-hidden="true">
                AI
              </span>
              <span>
                <strong>{AGENT_NAME}</strong>
                <small>{sessions.length} 个会话 · 设备已连接</small>
              </span>
            </div>
            <button
              type="button"
              className={layoutStyles.drawerClose}
              onClick={() => setDrawerOpen(false)}
              aria-label="关闭会话列表"
            >
              <X aria-hidden="true" />
            </button>
          </div>
          {renderSessionList(layoutStyles.sessionListPanel)}
        </div>
      </Drawer>
    </main>
  );
}

export default App;
