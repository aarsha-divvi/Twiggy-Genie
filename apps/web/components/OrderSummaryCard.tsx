
'use client';

import { AlertTriangle, Check, Clock, ShieldCheck, X } from 'lucide-react';
import type { OrderPreviewPayload } from '@twiggy/shared';

interface Props {
  preview: OrderPreviewPayload;
  disabled?: boolean;
  onConfirm: (
    preview: OrderPreviewPayload,
    highValueApproved: boolean,
  ) => void;
  onCancel: () => void;
}

export function OrderSummaryCard({
  preview,
  disabled,
  onConfirm,
  onCancel,
}: Props) {
  const highValue = preview.guardrails.requires_high_value_approval;

  return (
    <div className="mt-3 rounded-2xl border border-[#E6DDD4] bg-white shadow-sm overflow-hidden animate-fade-in-up">
      <div className="px-4 py-3 bg-[#FFF8F3] border-b border-[#EFE3D8] flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#EA580C]">
            Order Summary · Ready for Review
          </p>

          <h4 className="text-sm font-bold text-[#1A1A1F] mt-0.5">
            {preview.restaurant.name}
          </h4>

          <p className="text-xs text-[#6B6B76]">
            {preview.restaurant.cuisine} · {preview.restaurant.city}
          </p>
        </div>

        <div className="flex items-center gap-1 text-xs font-medium text-[#1A1A1F] bg-white px-2.5 py-1 rounded-full border border-[#EAE3DC]">
          <Clock className="w-3.5 h-3.5 text-[#EA580C]" />
          <span>{preview.eta.total_eta_minutes} min</span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="space-y-1.5">
          {preview.items.map((item) => (
            <div
              key={item.dish_id}
              className="flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-sm border shrink-0 flex items-center justify-center ${
                    item.veg_type === 'veg'
                      ? 'border-[#15803D]'
                      : 'border-[#B91C1C]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      item.veg_type === 'veg'
                        ? 'bg-[#15803D]'
                        : 'bg-[#B91C1C]'
                    }`}
                  />
                </span>

                <span className="text-[#1A1A1F] truncate">
                  {item.quantity} × {item.name}
                </span>
              </div>

              <span className="font-medium text-[#1A1A1F] shrink-0">
                ₹{item.line_total}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-[#E5DDD4] pt-2.5 space-y-1 text-xs text-[#5B5B66]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>₹{preview.pricing.subtotal}</span>
          </div>

          <div className="flex justify-between">
            <span>Delivery ({preview.eta.distance_km} km)</span>
            <span>
              {preview.pricing.delivery_fee === 0
                ? 'FREE'
                : `₹${preview.pricing.delivery_fee}`}
            </span>
          </div>

          <div className="flex justify-between text-sm font-bold text-[#1A1A1F] pt-1">
            <span>Total</span>
            <span>₹{preview.pricing.total}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ECFDF3] text-[#15803D]">
            <ShieldCheck className="w-3 h-3" />
            Diet verified
          </span>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ECFDF3] text-[#15803D]">
            <ShieldCheck className="w-3 h-3" />
            Allergen safe
          </span>

          {preview.guardrails.budget_ok && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F3EF] text-[#5B5B66]">
              Within ₹{preview.guardrails.user_budget} budget
            </span>
          )}
        </div>

        {highValue && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 p-2.5 flex items-start gap-2 text-xs text-[#92400E]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              Total exceeds ₹2,000. Explicit re-approval is required before
              Twiggy Genie places this order.
            </span>
          </div>
        )}

        <div className="text-[11px] text-[#8A8A96] font-mono truncate">
          Confirmation ID: {preview.confirmation_id}
        </div>

        <p className="text-xs text-[#6B6B76]">
          This is only an order preview. Nothing will be placed until you
          explicitly confirm.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirm(preview, highValue)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-sm font-semibold py-2.5 px-4 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {highValue ? 'Yes, Approve & Place Order' : 'Yes, Place Order'}
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#DFD7CE] hover:bg-[#F7F3EF] disabled:opacity-50 text-[#1A1A1F] text-sm font-medium py-2.5 px-4 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            No, Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
