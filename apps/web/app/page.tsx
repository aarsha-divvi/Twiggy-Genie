
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Menu,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

import type { OrderPreviewPayload, ToolTraceEvent } from '@twiggy/shared';

import {
  API_URL,
  api,
  streamChatMessage,
  type CartData,
  type ChatMessageItem,
  type ConversationSummary,
  type OrderRecord,
  type UserProfileData,
} from '@/lib/api';

import { LeftSidebar } from '@/components/LeftSidebar';
import { CartSidebar } from '@/components/CartSidebar';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { ToolTraceCard } from '@/components/ToolTraceCard';
import { OrderSummaryCard } from '@/components/OrderSummaryCard';

import {
  AuthModal,
  McpSettingsModal,
  OrdersModal,
  ProfileModal,
} from '@/components/Modals';

function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);

  return (
    <span className="whitespace-pre-wrap leading-relaxed genie-prose">
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }

        if (part.startsWith('_') && part.endsWith('_')) {
          return <em key={idx}>{part.slice(1, -1)}</em>;
        }

        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}

export default function TwiggyGenieApp() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfileData | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  const [cart, setCart] = useState<CartData | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [listening, setListening] = useState(false);

  const [liveToast, setLiveToast] = useState<string | null>(null);

  const [showAuth, setShowAuth] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recognitionRef = useRef<{
    start: () => void;
    stop: () => void;
    onresult: ((event: any) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
    lang: string;
  } | null>(null);

  // Authentication is valid only after both token and user are loaded.
  const isAuthenticated = Boolean(token && user);

  const showToast = useCallback((message: string, duration = 4000) => {
    setLiveToast(message);

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = setTimeout(() => {
      setLiveToast(null);
      toastTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }

      recognitionRef.current?.stop();
    };
  }, []);

  // Load user information after login or when restoring a saved session.
  const hydrateSession = useCallback(async (authToken: string) => {
    const [meRes, cartRes, convRes, ordersRes] = await Promise.all([
      api.me(authToken),
      api.getCart(authToken),
      api.listConversations(authToken),
      api.listOrders(authToken),
    ]);

    setToken(authToken);
    setUser(meRes.user);
    setCart(cartRes);
    setConversations(convRes.conversations);
    setOrders(ordersRes.orders);

    window.localStorage.setItem('twiggy_token', authToken);
  }, []);

  // Restore an existing login after refreshing the browser.
  useEffect(() => {
    const saved = window.localStorage.getItem('twiggy_token');

    if (!saved) return;

    hydrateSession(saved).catch(() => {
      window.localStorage.removeItem('twiggy_token');
      setToken(null);
      setUser(null);
      setCart(null);
      setConversations([]);
      setOrders([]);
    });
  }, [hydrateSession]);

  // Listen for order status updates only while logged in.
  useEffect(() => {
    if (!token || !user) return;

    const es = new EventSource(
      `${API_URL}/api/orders/stream?token=${encodeURIComponent(token)}`,
    );

    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);

        if (data?.order_number && data?.status) {
          showToast(`Order ${data.order_number}: ${data.status}`, 5000);

          api.listOrders(token)
            .then((res) => setOrders(res.orders))
            .catch(() => undefined);
        }
      } catch {
        // Ignore invalid events and heartbeat messages.
      }
    };

    es.onerror = () => {
      // EventSource automatically reconnects.
    };

    return () => es.close();
  }, [token, user, showToast]);

  const handleLogout = () => {
    window.localStorage.removeItem('twiggy_token');

    recognitionRef.current?.stop();
    recognitionRef.current = null;

    setToken(null);
    setUser(null);
    setCart(null);
    setConversations([]);
    setActiveConvId(null);
    setMessages([]);
    setOrders([]);

    setInput('');
    setListening(false);

    setShowProfile(false);
    setShowOrders(false);
    setShowSettings(false);
    setShowAuth(false);

    setMobileLeftOpen(false);
    setMobileCartOpen(false);
  };

  const ensureAuth = (): boolean => {
    if (!isAuthenticated) {
      setShowAuth(true);
      return false;
    }

    return true;
  };

  const handleSelectConversation = async (id: string) => {
    if (!token) return;

    try {
      const res = await api.getConversation(token, id);

      setActiveConvId(res.conversation.id);

      setMessages(
        res.conversation.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          toolTraces: m.toolTraces || [],
          orderPreview: m.orderPreview || null,
          placedOrder: m.metadata?.placedOrder || null,
          createdAt: m.createdAt,
        })),
      );

      setMobileLeftOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to load conversation',
      );
    }
  };

  const handleDeleteConversation = async (id: string) => {
    if (!token) return;

    try {
      await api.deleteConversation(token, id);

      setConversations((prev) => prev.filter((c) => c.id !== id));

      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to delete conversation',
      );
    }
  };

  const handleSend = async (
    rawText?: string,
    opts?: {
      confirmationId?: string;
      highValueApproved?: boolean;
    },
  ) => {
    const messageText = (rawText ?? input).trim();

    if (!messageText || sending) return;
    if (!ensureAuth() || !token) return;

    setInput('');
    setSending(true);

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        content: messageText,
      },
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        toolTraces: [],
      },
    ]);

    let streamedText = '';
    const traceMap = new Map<string, ToolTraceEvent>();

    try {
      await streamChatMessage({
        token,
        message: messageText,
        conversationId: activeConvId,
        confirmationId: opts?.confirmationId,
        highValueApproved: opts?.highValueApproved,

        onMeta: (data) => {
          setActiveConvId(data.conversation_id);
        },

        onTrace: (trace) => {
          traceMap.set(`${trace.tool}:${trace.label}`, trace);

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    toolTraces: Array.from(traceMap.values()),
                  }
                : msg,
            ),
          );
        },

        onToken: (chunk) => {
          streamedText += chunk;

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, content: streamedText }
                : msg,
            ),
          );
        },

        onCart: (nextCart) => {
          setCart(nextCart);
        },

        onDone: async (done) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    content: done.reply,
                    toolTraces: done.tool_traces,
                    orderPreview: done.order_preview,
                    placedOrder: done.placed_order,
                  }
                : msg,
            ),
          );

          try {
            const [convRes, ordRes] = await Promise.all([
              api.listConversations(token),
              api.listOrders(token),
            ]);

            setConversations(convRes.conversations);
            setOrders(ordRes.orders);
          } catch {
            // Keep the completed chat response if refreshing fails.
          }
        },

        onError: (errMsg) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    content: `Sorry, something went wrong: ${errMsg}`,
                  }
                : msg,
            ),
          );
        },
      });
    } catch (err) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMsgId
            ? {
                ...msg,
                content: `Sorry, something went wrong: ${
                  err instanceof Error ? err.message : 'Chat request failed'
                }`,
              }
            : msg,
        ),
      );
    } finally {
      setSending(false);
    }
  };

  const handleUpdateQty = async (dishId: string, qty: number) => {
    if (!token) return;

    setCartBusy(true);

    try {
      const res = await api.updateCartQty(token, dishId, qty);
      setCart(res.cart);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to update cart',
      );
    } finally {
      setCartBusy(false);
    }
  };

  const handleRemoveItem = async (dishId: string) => {
    if (!token) return;

    setCartBusy(true);

    try {
      const res = await api.removeCartItem(token, dishId);
      setCart(res.cart);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to remove item',
      );
    } finally {
      setCartBusy(false);
    }
  };

  const handleClearCart = async () => {
    if (!token) return;

    setCartBusy(true);

    try {
      const res = await api.clearCart(token);
      setCart(res.cart);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to clear cart',
      );
    } finally {
      setCartBusy(false);
    }
  };

  const handleCheckoutPreview = async () => {
    if (!token || !isAuthenticated) {
      setShowAuth(true);
      return;
    }

    setCartBusy(true);

    try {
      const preview = await api.previewOrder(token);

      setMessages((prev) => [
        ...prev,
        {
          id: `prev-${Date.now()}`,
          role: 'assistant',
          content:
            "I've double-checked your cart against your diet, allergen, and budget guardrails. Please review your order summary below:",
          orderPreview: preview,
        },
      ]);

      setMobileCartOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to preview order',
      );
    } finally {
      setCartBusy(false);
    }
  };

  const handleConfirmPreview = (
    preview: OrderPreviewPayload,
    highValueApproved: boolean,
  ) => {
    handleSend(
      highValueApproved
        ? 'Yes, approve and place this high-value order'
        : 'Yes, place the order',
      {
        confirmationId: preview.confirmation_id,
        highValueApproved,
      },
    );
  };

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;

    if (!isAuthenticated) {
      setShowAuth(true);
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const browserWindow = window as any;

    const SpeechRecognition =
      browserWindow.SpeechRecognition ||
      browserWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast('Voice input is not supported in this browser.', 3000);
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      recognitionRef.current = recognition;
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;

        if (transcript) {
          setInput(transcript);
        }
      };

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognition.onerror = () => {
        setListening(false);
        recognitionRef.current = null;
        showToast('Voice recognition failed. Please try again.');
      };

      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      recognitionRef.current = null;
      showToast('Unable to start voice recognition.');
    }
  };

  const cartCount =
    cart?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FFFCFA]">

      {/* Mobile overlay: only available after login */}
      {isAuthenticated && (mobileLeftOpen || mobileCartOpen) && (
        <div
          className="fixed inset-0 z-30 bg-black/30 xl:hidden"
          onClick={() => {
            setMobileLeftOpen(false);
            setMobileCartOpen(false);
          }}
        />
      )}

      {/* Sidebar: hidden before login */}
      {isAuthenticated && (
        <LeftSidebar
          user={user}
          conversations={conversations}
          activeConversationId={activeConvId}
          onNewChat={() => {
            setActiveConvId(null);
            setMessages([]);
            setMobileLeftOpen(false);
          }}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onOpenOrders={() => {
            if (!ensureAuth() || !token) return;

            api.listOrders(token)
              .then((res) => setOrders(res.orders))
              .catch(() => showToast('Unable to load orders'));

            setShowOrders(true);
          }}
          onOpenProfile={() => {
            if (!ensureAuth()) return;
            setShowProfile(true);
          }}
          onOpenSettings={() => {
            if (!ensureAuth()) return;
            setShowSettings(true);
          }}
          onOpenAuth={() => setShowAuth(true)}
          onLogout={handleLogout}
          mobileOpen={mobileLeftOpen}
          onCloseMobile={() => setMobileLeftOpen(false)}
        />
      )}

      <main className="flex-1 flex flex-col min-w-0 h-full">

        {/* Header */}
        <header className="h-14 shrink-0 px-4 border-b border-[#EAE3DC] bg-white/90 backdrop-blur-xs flex items-center justify-between gap-3">

          <div className="flex items-center gap-2.5 min-w-0">

            {/* Mobile menu: only after login */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setMobileLeftOpen(true)}
                className="p-2 rounded-xl hover:bg-[#F7F3EF] text-[#1A1A1F] lg:hidden cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-[#1A1A1F] truncate">
                Genie AI Assistant
              </span>

              {isAuthenticated && user && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF3] text-[#15803D]">
                  <ShieldCheck className="w-3 h-3" />

                  {user.diet.toUpperCase()}

                  {user.allergens.length > 0
                    ? ` · No ${user.allergens.join(', ')}`
                    : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">

            {/* Login button: only before login */}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold px-3 py-1.5 cursor-pointer"
              >
                Sign in / Demo
              </button>
            )}

            {/* Mobile cart: only after login */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="relative p-2 rounded-xl hover:bg-[#F7F3EF] text-[#1A1A1F] xl:hidden cursor-pointer"
                aria-label="Open cart"
              >
                <ShoppingBag className="w-5 h-5" />

                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        {/* Toast notification */}
        {liveToast && (
          <div className="mx-4 mt-2 px-3.5 py-2 rounded-xl bg-[#1A1A1F] text-white text-xs font-medium flex items-center justify-between shadow-md animate-fade-in-up">
            <span>{liveToast}</span>

            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-white/70 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main content */}
        <div className="flex-1 overflow-y-auto px-4 py-4">

          {messages.length === 0 ? (
            <WelcomeScreen
              onPickPrompt={(prompt) => {
                if (!isAuthenticated) {
                  setShowAuth(true);
                  return;
                }

                setInput(prompt);
              }}
              userCity={user?.city}
            />
          ) : (
            <div className="max-w-2xl mx-auto space-y-5">

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 animate-fade-in-up ${
                    msg.role === 'user'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >

                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-xl bg-[#FFF3EB] border border-[#FCD9BD] text-[#EA580C] flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={
                      msg.role === 'user'
                        ? 'max-w-[82%]'
                        : 'flex-1 min-w-0'
                    }
                  >

                    {msg.role === 'assistant' &&
                      msg.toolTraces &&
                      msg.toolTraces.length > 0 && (
                        <ToolTraceCard traces={msg.toolTraces} />
                      )}

                    <div
                      className={`rounded-2xl px-4 py-3 text-sm ${
                        msg.role === 'user'
                          ? 'bg-[#1A1A1F] text-white rounded-tr-sm'
                          : 'bg-white border border-[#EAE3DC] text-[#1A1A1F] rounded-tl-sm shadow-2xs'
                      }`}
                    >
                      {msg.content ? (
                        <FormattedText text={msg.content} />
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#8A8A96]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C] animate-pulse" />
                          Genie is checking live restaurants &amp; guardrails…
                        </span>
                      )}
                    </div>
                    {msg.role === 'assistant' && msg.orderPreview && (
  <OrderSummaryCard
    preview={msg.orderPreview}
    disabled={sending}
    onConfirm={handleConfirmPreview}
    onCancel={() => {
      setMessages((prev) =>
        prev.map((message) =>
          message.id === msg.id
            ? { ...message, orderPreview: null }
            : message,
        ),
      );
    }}
  />
)}
                  </div>
                </div>
              ))}

              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Chat input: hidden until authenticated */}
        {isAuthenticated && (
          <div className="shrink-0 p-4 pt-2 border-t border-[#EAE3DC] bg-white">

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="max-w-2xl mx-auto flex items-center gap-2 rounded-2xl border border-[#DFD7CE] bg-[#FFFCFA] px-3 py-2 focus-within:border-[#EA580C] focus-within:ring-2 focus-within:ring-[#EA580C]/15 transition-all"
            >
              <button
                type="button"
                onClick={toggleVoiceInput}
                title="Voice ordering"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  listening
                    ? 'bg-[#FEF2F2] text-[#B91C1C]'
                    : 'text-[#8A8A96] hover:bg-[#F3EDE6] hover:text-[#1A1A1F]'
                }`}
              >
                {listening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                id="chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                placeholder={`Tell Genie what you're craving in ${user?.city ?? 'your city'}…`}
                className="flex-1 bg-transparent text-sm text-[#1A1A1F] placeholder:text-[#9A9289] focus:outline-none py-1.5"
              />

              <button
                id="chat-send-btn"
                type="submit"
                disabled={sending || !input.trim()}
                className="p-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-40 text-white transition-colors cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            <p className="text-[11px] text-center text-[#8A8A96] mt-2">
              All orders require explicit confirmation via a single-use MCP
              confirmation ID. Restaurant descriptions are treated as untrusted
              data.
            </p>
          </div>
        )}
      </main>

      {/* Cart: hidden until authenticated */}
      {isAuthenticated && (
        <CartSidebar
          cart={cart}
          busy={cartBusy}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
          onCheckoutPreview={handleCheckoutPreview}
          mobileOpen={mobileCartOpen}
          onCloseMobile={() => setMobileCartOpen(false)}
        />
      )}

      {/* Authentication modal */}
      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(_user, authToken) => {
            hydrateSession(authToken)
              .then(() => {
                setShowAuth(false);
              })
              .catch((err) => {
                showToast(
                  err instanceof Error
                    ? err.message
                    : 'Unable to load your account',
                );
              });
          }}
        />
      )}

      {/* Profile modal */}
      {showProfile && user && token && isAuthenticated && (
        <ProfileModal
          user={user}
          token={token}
          onClose={() => setShowProfile(false)}
          onUpdated={(updatedUser) => {
            setUser(updatedUser);

            api.getCart(token)
              .then(setCart)
              .catch(() => undefined);
          }}
        />
      )}

      {/* Orders modal */}
      {showOrders && token && isAuthenticated && (
        <OrdersModal
          orders={orders}
          onClose={() => setShowOrders(false)}
          onCancel={async (orderId) => {
            try {
              await api.cancelOrder(token, orderId);

              const res = await api.listOrders(token);
              setOrders(res.orders);
            } catch (err) {
              showToast(
                err instanceof Error
                  ? err.message
                  : 'Unable to cancel order',
              );
            }
          }}
          onAdvance={async () => {
            try {
              await api.advanceOrdersSimulator(token);

              const res = await api.listOrders(token);
              setOrders(res.orders);
            } catch (err) {
              showToast(
                err instanceof Error
                  ? err.message
                  : 'Unable to advance orders',
              );
            }
          }}
        />
      )}

      {/* MCP settings modal */}
      {showSettings && isAuthenticated && (
        <McpSettingsModal
          token={token}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
