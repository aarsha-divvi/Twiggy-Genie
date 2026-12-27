'use client';

import {
  Clock,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { ConversationSummary, UserProfileData } from '@/lib/api';

interface Props {
  user: UserProfileData | null;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onOpenOrders: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function LeftSidebar({
  user,
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenOrders,
  onOpenProfile,
  onOpenSettings,
  onOpenAuth,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: Props) {
  return (
    <aside
      className={`${
        mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden lg:flex'
      } w-64 shrink-0 flex-col bg-[#F7F3EF] border-r border-[#EAE3DC] h-full`}
    >
      {/* Brand header */}
      <div className="p-4 flex items-center justify-between border-b border-[#EAE3DC]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-[#1A1A1F] leading-none">
              Twiggy Genie
            </h1>
            <p className="text-[11px] text-[#8A8A96] mt-0.5 font-medium">AI Ordering · MCP</p>
          </div>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg hover:bg-[#EAE3DC] text-[#5B5B66] lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          id="new-chat-btn"
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1A1A1F] hover:bg-[#2F2F37] text-white text-sm font-semibold py-2.5 px-3 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New chat</span>
        </button>
      </div>

      {/* Conversations */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-2">
        <p className="px-2 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8A8A96]">
          Recent chats
        </p>
        {conversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-[#8A8A96]">No previous chats yet. Start craving!</p>
        ) : (
          <div className="space-y-1">
            {conversations.map((c) => {
              const active = c.id === activeConversationId;
              return (
                <div
                  key={c.id}
                  className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                    active ? 'bg-white text-[#1A1A1F] shadow-xs border border-[#EAE3DC]' : 'text-[#5B5B66] hover:bg-[#EFE9E2]'
                  }`}
                  onClick={() => {
                    onSelectConversation(c.id);
                    onCloseMobile?.();
                  }}
                >
                  <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#EA580C]' : 'text-[#8A8A96]'}`} />
                  <span className="truncate flex-1 font-medium">{c.title}</span>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(c.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#EAE3DC] text-[#8A8A96] hover:text-[#B91C1C] transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Navigation & Profile */}
      <div className="p-2.5 border-t border-[#EAE3DC] space-y-1">
        <button
          id="nav-orders-btn"
          type="button"
          onClick={() => {
            onOpenOrders();
            onCloseMobile?.();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#1A1A1F] hover:bg-[#EFE9E2] transition-colors cursor-pointer"
        >
          <Clock className="w-4 h-4 text-[#5B5B66]" />
          <span>Order history</span>
        </button>

        <button
          id="nav-profile-btn"
          type="button"
          onClick={() => {
            onOpenProfile();
            onCloseMobile?.();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#1A1A1F] hover:bg-[#EFE9E2] transition-colors cursor-pointer"
        >
          <User className="w-4 h-4 text-[#5B5B66]" />
          <span>Profile & diet</span>
        </button>

        <button
          id="nav-settings-btn"
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#1A1A1F] hover:bg-[#EFE9E2] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#5B5B66]" />
          <span>MCP Settings</span>
        </button>

        {user ? (
          <div className="mt-2 p-2.5 rounded-xl bg-white border border-[#EAE3DC]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1A1A1F] truncate">{user.name}</p>
                <p className="text-[11px] text-[#6B6B76] truncate">
                  {user.city} · {user.diet.toUpperCase()} · ₹{user.budget}
                </p>
              </div>
              <button
                type="button"
                title="Sign out"
                onClick={onLogout}
                className="p-1.5 rounded-lg hover:bg-[#F7F3EF] text-[#8A8A96] hover:text-[#1A1A1F] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            {user.allergens.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {user.allergens.map((a) => (
                  <span
                    key={a}
                    className="px-1.5 py-0.5 rounded-md bg-[#FEF2F2] text-[#B91C1C] text-[10px] font-semibold"
                  >
                    No {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <button
            id="nav-signin-btn"
            type="button"
            onClick={onOpenAuth}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold py-2 px-3 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </aside>
  );
}
