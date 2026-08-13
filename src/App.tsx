import type { IMessageItem } from '@/index';
import {
  ChatSender,
  CLASS_PREFIX,
  MessageItemRole,
  MessageList,
} from '@/index';
import '@/ConversationLayout/index.less';
import { Drawer } from 'antd';
import { Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = useIsMobile();
  const { loading, messages, setMessages, streaming } = useConversationRuntime(
    selectedConversationId,
  );

  // 视口回到桌面端时关闭抽屉，避免残留移动端遮罩状态。
  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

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

  // 移动端选中会话后自动关闭抽屉，桌面端仅切换会话。
  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setDrawerOpen(false);
  }

  const activeSession = sessions.find(
    (session) => session.conversationId === selectedConversationId,
  );
  const activeTitle = activeSession?.title || '新会话';
  const isRunning = loading || streaming;

  const sessionList = (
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
        {!isMobile ? sessionList : null}

        <div className={layoutStyles.conversationWrap}>
          {isMobile ? (
            <header className={styles.topbar}>
              <button
                type="button"
                className={styles.menuButton}
                aria-label="打开会话列表"
                onClick={() => setDrawerOpen(true)}
              >
                <Menu aria-hidden="true" />
              </button>
              <div className={styles.topbarTitle}>
                <strong>{activeTitle}</strong>
                <span>
                  {isRunning ? 'AI Code Agent · 运行中' : 'AI Code Agent'}
                </span>
              </div>
              <span className={styles.topbarSpacer} aria-hidden="true" />
            </header>
          ) : null}

          <section
            className={conversationClass}
            data-testid="conversation"
            data-conversation-id={selectedConversationId}
            data-loading={loading ? 'true' : 'false'}
          >
            <MessageList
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
            className={styles.sessionDrawer}
            placement="left"
            width="min(326px, 85vw)"
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            title={
              <div className={styles.drawerTitle}>
                <span className={styles.agentMark}>AI</span>
                <span className={styles.drawerTitleText}>
                  <strong>AI Code Agent</strong>
                  <small>{sessions.length} 个会话 · 设备已连接</small>
                </span>
              </div>
            }
            styles={{ body: { padding: 0, overflow: 'hidden' } }}
          >
            {sessionList}
          </Drawer>
        ) : null}
      </div>
    </main>
  );
}

export default App;
