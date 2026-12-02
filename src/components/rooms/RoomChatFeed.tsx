'use client';

import React from 'react';

export interface ChatMessageItem {
  id: string;
  category: 'chat' | 'gift' | 'system';
  senderName?: string;
  text: string;
  ts: number;
}

interface RoomChatFeedProps {
  chatTab: 'all' | 'gift' | 'system';
  onChangeTab: (tab: 'all' | 'gift' | 'system') => void;
  messages: ChatMessageItem[];
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  lang: 'ar' | 'en';
}

export function RoomChatFeed({
  chatTab,
  onChangeTab,
  messages,
  chatEndRef,
  lang,
}: RoomChatFeedProps) {
  return (
    <div className="relative z-10 flex-1 min-h-0 flex flex-col px-3">
      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-white/10 pb-1.5 mb-2 text-xs font-bold">
        {(
          [
            { id: 'all', labelAr: 'جميع', labelEn: 'All' },
            { id: 'gift', labelAr: 'هدية', labelEn: 'Gifts' },
            { id: 'system', labelAr: 'خبر', labelEn: 'News' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => onChangeTab(tab.id)}
            className={`pb-1 transition ${
              chatTab === tab.id
                ? 'text-white border-b-2 border-amber-400'
                : 'text-white/55 hover:text-white/80'
            }`}
          >
            {lang === 'ar' ? tab.labelAr : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-2 pb-2 pr-0.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-2xl px-3 py-2 text-xs leading-relaxed backdrop-blur-sm border ${
              msg.category === 'gift'
                ? 'bg-amber-500/20 border-amber-400/30 text-amber-100'
                : msg.category === 'system'
                  ? 'bg-black/40 border-white/10 text-slate-200'
                  : 'bg-black/35 border-white/10 text-white'
            }`}
          >
            {msg.senderName && (
              <span className="font-extrabold text-amber-300 ml-1.5">{msg.senderName}:</span>
            )}
            <span>{msg.text}</span>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>
    </div>
  );
}
