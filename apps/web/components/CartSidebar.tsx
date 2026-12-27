'use client';

import { Clock, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartData } from '@/lib/api';

interface Props {
  cart: CartData | null;
  busy?: boolean;
  onUpdateQty: (dishId: string, qty: number) => void;
  onRemoveItem: (dishId: string) => void;
  onClearCart: () => void;
  onCheckoutPreview: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function getCuisineThumb(cuisine?: string): string {
  const c = (cuisine || '').toLowerCase();
  if (c.includes('south')) return '/images/dosa.jpg';
  if (c.includes('healthy')) return '/images/healthy.jpg';
  return '/images/biryani.jpg';
}

export function CartSidebar({
  cart,
  busy,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onCheckoutPreview,
  mobileOpen,
  onCloseMobile,
}: Props) {
  const hasItems = Boolean(cart && !cart.empty && cart.items.length > 0);

  return (
    <aside
      className={`${
        mobileOpen ? 'fixed inset-y-0 right-0 z-40 flex' : 'hidden xl:flex'
      } w-80 shrink-0 flex-col bg-white border-l border-[#EAE3DC] h-full`}
    >
      <div className="p-4 border-b border-[#EAE3DC] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#EA580C]" />
          <h2 className="text-sm font-bold text-[#1A1A1F]">Live Cart</h2>
          {hasItems && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF3EB] text-[#EA580C]">
              {cart!.items.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {hasItems && (
            <button
              type="button"
              disabled={busy}
              onClick={onClearCart}
              className="text-[11px] font-medium text-[#8A8A96] hover:text-[#B91C1C] px-2 py-1 rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg hover:bg-[#F7F3EF] text-[#5B5B66] xl:hidden cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!hasItems ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
          <div className="w-14 h-14 rounded-2xl bg-[#F7F3EF] flex items-center justify-center mb-3">
            <ShoppingBag className="w-6 h-6 text-[#A39A90]" />
          </div>
          <p className="text-sm font-semibold text-[#1A1A1F]">Your cart is empty</p>
          <p className="text-xs text-[#8A8A96] mt-1 leading-relaxed">
            Tell Genie what you&apos;re craving and it will validate safety, ETA, and budget before adding dishes here.
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Restaurant Card */}
            {cart!.restaurant && (
              <div className="rounded-xl overflow-hidden border border-[#EAE3DC] bg-[#FFFCFA]">
                <div className="h-20 w-full relative overflow-hidden bg-[#F7F3EF]">
                  <img
                    src={getCuisineThumb(cart!.restaurant.cuisine)}
                    alt={cart!.restaurant.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1A1A1F] truncate">{cart!.restaurant.name}</p>
                    <p className="text-[11px] text-[#6B6B76] truncate">
                      {cart!.restaurant.cuisine} · {cart!.restaurant.city}
                    </p>
                  </div>
                  {cart!.eta && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF3EB] text-[#EA580C] shrink-0">
                      <Clock className="w-3 h-3" />
                      {cart!.eta.total_eta_minutes}m
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="space-y-2.5">
              {cart!.items.map((item) => (
                <div
                  key={item.dish_id}
                  className="p-3 rounded-xl border border-[#EAE3DC] bg-white space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-sm border shrink-0 flex items-center justify-center ${
                            item.veg_type === 'veg' ? 'border-[#15803D]' : 'border-[#B91C1C]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.veg_type === 'veg' ? 'bg-[#15803D]' : 'bg-[#B91C1C]'
                            }`}
                          />
                        </span>
                        <p className="text-xs font-semibold text-[#1A1A1F] truncate">{item.name}</p>
                      </div>
                      <p className="text-[11px] text-[#8A8A96] mt-0.5">
                        ₹{item.unit_price} each · {item.prep_minutes}m prep
                        {item.jain_friendly ? ' · Jain' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRemoveItem(item.dish_id)}
                      className="p-1 text-[#A39A90] hover:text-[#B91C1C] cursor-pointer"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-[#EAE3DC] bg-[#FAF6F2]">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                        className="p-1.5 text-[#5B5B66] hover:text-[#1A1A1F] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-bold text-[#1A1A1F]">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                        className="p-1.5 text-[#5B5B66] hover:text-[#1A1A1F] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-xs font-bold text-[#1A1A1F]">₹{item.line_total}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Guardrail status badge */}
            <div className="rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] px-3 py-2 flex items-center gap-2 text-[11px] font-medium text-[#15803D]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {cart!.validation.diet_ok && cart!.validation.allergens_ok
                  ? 'Diet & allergen guardrails passed'
                  : cart!.validation.issues[0] || 'Check safety warnings'}
              </span>
            </div>
          </div>

          {/* Price Breakdown & Checkout Preview CTA */}
          <div className="p-4 border-t border-[#EAE3DC] bg-[#FFFCFA] space-y-3">
            <div className="space-y-1 text-xs text-[#5B5B66]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{cart!.pricing.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>{cart!.pricing.delivery_fee === 0 ? 'FREE' : `₹${cart!.pricing.delivery_fee}`}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#1A1A1F] pt-1.5 border-t border-[#EAE3DC]">
                <span>Total</span>
                <span>₹{cart!.pricing.total}</span>
              </div>
            </div>

            <button
              id="cart-preview-btn"
              type="button"
              disabled={busy}
              onClick={onCheckoutPreview}
              className="w-full rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-sm font-semibold py-2.5 px-4 transition-colors shadow-xs cursor-pointer"
            >
              Preview Order
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
