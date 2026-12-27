
'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FastForward,
  MapPin,
  Package,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import {
  MCP_URL,
  api,
  type OrderRecord,
  type UserProfileData,
} from '@/lib/api';

const ALLERGEN_OPTIONS = [
  'peanut',
  'tree_nut',
  'dairy',
  'gluten',
  'soy',
  'egg',
  'shellfish',
];

const CITY_OPTIONS = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Hyderabad',
  'Pune',
  'Chennai',
];

const ORDER_STEPS = [
  { status: 'PLACED', label: 'Order placed', description: 'Your order has been received.', icon: Package },
  { status: 'ACCEPTED', label: 'Order accepted', description: 'The restaurant accepted your order.', icon: CheckCircle2 },
  { status: 'PREPARING', label: 'Preparing food', description: 'Your food is being prepared.', icon: Store },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for delivery', description: 'Your order is on its way.', icon: Bike },
  { status: 'DELIVERED', label: 'Delivered', description: 'Your order has been delivered.', icon: Check },
];

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#EAE3DC] shadow-xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden animate-fade-in-up">
        <div className="px-5 py-4 border-b border-[#EAE3DC] flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1A1A1F]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F7F3EF] text-[#5B5B66] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function AuthModal({
  onSuccess,
  onClose,
}: {
  onSuccess: (user: UserProfileData, token: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('demo@twiggygenie.ai');
  const [password, setPassword] = useState('Password123!');
  const [diet, setDiet] = useState('veg');
  const [city, setCity] = useState('Bengaluru');
  const [budget, setBudget] = useState(500);
  const [allergens, setAllergens] = useState<string[]>(['peanut']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({
              name,
              email,
              password,
              diet,
              allergens,
              city,
              budget: Number(budget),
            });

      onSuccess(res.user, res.token);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed',
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleAllergen = (allergen: string) => {
    setAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((item) => item !== allergen)
        : [...prev, allergen],
    );
  };

  return (
    <ModalShell
      title={
        mode === 'login'
          ? 'Sign in to Twiggy Genie'
          : 'Create your Twiggy Genie account'
      }
      onClose={onClose}
    >
      <div className="flex rounded-xl bg-[#F7F3EF] p-1 mb-4">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mode === 'login'
              ? 'bg-white text-[#1A1A1F] shadow-xs'
              : 'text-[#5B5B66]'
          }`}
        >
          Sign in
        </button>

        <button
          type="button"
          onClick={() => setMode('register')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mode === 'register'
              ? 'bg-white text-[#1A1A1F] shadow-xs'
              : 'text-[#5B5B66]'
          }`}
        >
          Sign up
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'register' && (
          <div>
            <label className="text-xs font-semibold text-[#5B5B66]">
              Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Nair"
              className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-[#5B5B66]">
            Email
          </label>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-[#5B5B66]">
            Password
          </label>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
        </div>

        {mode === 'register' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs font-semibold text-[#5B5B66]">
                  Diet
                </label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm bg-white"
                >
                  <option value="veg">Veg</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-veg</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#5B5B66]">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm bg-white"
                >
                  {CITY_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#5B5B66]">
                  Budget (₹)
                </label>
                <input
                  type="number"
                  min={100}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5B5B66]">
                Allergens to strictly block
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((allergen) => (
                  <button
                    key={allergen}
                    type="button"
                    onClick={() => toggleAllergen(allergen)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                      allergens.includes(allergen)
                        ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#B91C1C]'
                        : 'bg-white border-[#EAE3DC] text-[#5B5B66]'
                    }`}
                  >
                    {allergen}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading
            ? 'Please wait...'
            : mode === 'login'
              ? 'Sign in'
              : 'Create account'}
        </button>

        {mode === 'login' && (
          <p className="text-[11px] text-center text-[#8A8A96]">
            Demo account pre-filled:{' '}
            <strong>demo@twiggygenie.ai</strong> /{' '}
            <strong>Password123!</strong>
          </p>
        )}
      </form>
    </ModalShell>
  );
}

export function ProfileModal({
  user,
  token,
  onUpdated,
  onClose,
}: {
  user: UserProfileData;
  token: string;
  onUpdated: (user: UserProfileData) => void;
  onClose: () => void;
}) {
  const [diet, setDiet] = useState(user.diet);
  const [city, setCity] = useState(user.city);
  const [budget, setBudget] = useState(user.budget);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [line1, setLine1] = useState(
    user.defaultAddress?.line1 || '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleAllergen = (allergen: string) => {
    setAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((item) => item !== allergen)
        : [...prev, allergen],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');

    try {
      const res = await api.updateProfile(token, {
        diet,
        city,
        budget: Number(budget),
        allergens,
        defaultAddressLine1: line1 || undefined,
      });

      onUpdated(res.user);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save preferences',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Dietary Profile & Preferences"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] px-3 py-2 flex items-center gap-2 text-xs text-[#15803D]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            These rules are enforced strictly in backend API & MCP tool code.
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="text-xs font-semibold text-[#5B5B66]">
              Diet
            </label>
            <select
              value={diet}
              onChange={(e) =>
                setDiet(e.target.value as UserProfileData['diet'])
              }
              className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm bg-white"
            >
              <option value="veg">Veg</option>
              <option value="jain">Jain</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="nonveg">Non-veg</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#5B5B66]">
              City
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm bg-white"
            >
              {CITY_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#5B5B66]">
              Budget (₹)
            </label>
            <input
              type="number"
              min={100}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-2.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#5B5B66]">
            Default delivery address
          </label>
          <input
            value={line1}
            onChange={(e) => setLine1(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DFD7CE] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-[#5B5B66]">
            Allergens to strictly block
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALLERGEN_OPTIONS.map((allergen) => (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergen(allergen)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  allergens.includes(allergen)
                    ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#B91C1C]'
                    : 'bg-white border-[#EAE3DC] text-[#5B5B66]'
                }`}
              >
                {allergens.includes(allergen)
                  ? `✓ No ${allergen}`
                  : allergen}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#B91C1C]">{error}</p>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="w-full rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold py-2.5 cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save preferences'}
        </button>
      </div>
    </ModalShell>
  );
}

function OrderTrackingView({
  order,
  onBack,
}: {
  order: OrderRecord;
  onBack: () => void;
}) {
  const currentStep = ORDER_STEPS.findIndex(
    (step) => step.status === order.status,
  );

  const isCancelled = order.status === 'CANCELLED';
  const isDelivered = order.status === 'DELIVERED';

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to orders
      </button>

      <div className="rounded-2xl bg-[#FFF3EB] border border-[#FCD9BD] p-4">
        <div className="flex items-center gap-2 text-[#EA580C] mb-2">
          <Package className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Order tracking
          </span>
        </div>

        <p className="text-lg font-bold text-[#1A1A1F]">
          {order.order_number}
        </p>

        <p className="text-sm text-[#5B5B66] mt-1">
          {order.restaurant.name}
        </p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#8A8A96]">Current status</p>
            <p className="text-sm font-bold text-[#1A1A1F] mt-1">
              {order.status.replaceAll('_', ' ')}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-[#8A8A96]">
              {isDelivered ? 'Delivery status' : 'Estimated time'}
            </p>
            <p className="text-xl font-bold text-[#EA580C] mt-1">
              {isDelivered
                ? 'Delivered'
                : isCancelled
                  ? 'Cancelled'
                  : `${order.eta_minutes} min`}
            </p>
          </div>
        </div>
      </div>

      {isCancelled ? (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
          <p className="text-sm font-bold text-[#B91C1C]">
            This order has been cancelled.
          </p>
          <p className="text-xs text-[#7F1D1D] mt-1">
            Tracking is no longer available for this order.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#EAE3DC] p-4">
          <h4 className="font-bold text-sm text-[#1A1A1F] mb-4">
            Delivery progress
          </h4>

          <div className="space-y-0">
            {ORDER_STEPS.map((step, index) => {
              const completed = index <= currentStep;
              const active = index === currentStep;
              const StepIcon = step.icon;

              return (
                <div key={step.status} className="flex gap-3 min-h-[68px]">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                        completed
                          ? 'bg-[#EA580C] border-[#EA580C] text-white'
                          : 'bg-white border-[#EAE3DC] text-[#A8A29E]'
                      }`}
                    >
                      <StepIcon className="w-4 h-4" />
                    </div>

                    {index !== ORDER_STEPS.length - 1 && (
                      <div
                        className={`w-0.5 flex-1 min-h-7 ${
                          index < currentStep
                            ? 'bg-[#EA580C]'
                            : 'bg-[#EAE3DC]'
                        }`}
                      />
                    )}
                  </div>

                  <div className="pb-5 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          completed
                            ? 'text-[#1A1A1F]'
                            : 'text-[#9A9289]'
                        }`}
                      >
                        {step.label}
                      </p>

                      {active && (
                        <span className="text-[10px] rounded-full bg-[#FFF3EB] text-[#EA580C] px-2 py-1 font-bold">
                          CURRENT
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#8A8A96] mt-1">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {isDelivered && (
            <div className="mt-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] p-3 flex items-center gap-2 text-sm text-[#15803D]">
              <CheckCircle2 className="w-5 h-5" />
              Your order has been delivered successfully!
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-[#EAE3DC] p-4">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-[#EA580C]" />
          <h4 className="text-sm font-bold text-[#1A1A1F]">
            Order status history
          </h4>
        </div>

        {order.status_history.length === 0 ? (
          <p className="text-xs text-[#8A8A96]">
            No status updates available yet.
          </p>
        ) : (
          <div className="space-y-3">
            {[...order.status_history]
              .sort(
                (a, b) =>
                  new Date(b.timestamp).getTime() -
                  new Date(a.timestamp).getTime(),
              )
              .map((entry, index) => (
                <div
                  key={`${entry.status}-${entry.timestamp}-${index}`}
                  className="flex gap-2"
                >
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-[#EA580C] shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-[#1A1A1F]">
                      {entry.status.replaceAll('_', ' ')}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-[#6B6B76] mt-0.5">
                        {entry.note}
                      </p>
                    )}
                    <p className="text-[10px] text-[#A8A29E] mt-1">
                      {new Date(entry.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#EAE3DC] p-4">
        <div className="flex items-center gap-2 mb-3">
          <MapPin className="w-4 h-4 text-[#EA580C]" />
          <h4 className="text-sm font-bold text-[#1A1A1F]">
            Restaurant details
          </h4>
        </div>

        <p className="text-sm font-semibold text-[#1A1A1F]">
          {order.restaurant.name}
        </p>
        <p className="text-xs text-[#8A8A96] mt-1">
          {order.restaurant.cuisine} · {order.restaurant.city}
        </p>
        <p className="text-[11px] text-[#8A8A96] mt-3">
          This screen shows order-status updates. Live courier GPS location
          is not available from the current order data.
        </p>
      </div>

      <div className="rounded-xl border border-[#EAE3DC] p-4">
        <h4 className="text-sm font-bold text-[#1A1A1F] mb-3">
          Items in your order
        </h4>

        <div className="space-y-2">
          {order.items.map((item, index) => (
            <div
              key={`${item.dish_id}-${index}`}
              className="flex justify-between gap-3 text-xs"
            >
              <span className="text-[#5B5B66]">
                {item.quantity} × {item.name}
              </span>
              <span className="font-semibold text-[#1A1A1F]">
                ₹{item.line_total}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-[#EAE3DC] mt-3 pt-3 flex justify-between">
          <span className="text-sm font-bold text-[#1A1A1F]">
            Total amount
          </span>
          <span className="text-sm font-bold text-[#EA580C]">
            ₹{order.pricing.total}
          </span>
        </div>
      </div>
    </div>
  );
}

export function OrdersModal({
  orders,
  onCancel,
  onAdvance,
  onClose,
}: {
  orders: OrderRecord[];
  onCancel: (orderId: string) => void;
  onAdvance: () => void;
  onClose: () => void;
}) {
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);

  const trackingOrder = orders.find(
    (order) => order.order_id === trackingOrderId,
  );

  return (
    <ModalShell
      title={trackingOrder ? 'Track Your Order' : 'Order History & Live Tracking'}
      onClose={onClose}
    >
      {trackingOrder ? (
        <OrderTrackingView
          order={trackingOrder}
          onBack={() => setTrackingOrderId(null)}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs text-[#6B6B76]">
              Follow your order from placement to delivery.
            </p>

            <button
              type="button"
              onClick={onAdvance}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] bg-[#FAF6F2] hover:bg-[#F3EDE6] px-2.5 py-1.5 text-[11px] font-semibold text-[#1A1A1F] cursor-pointer"
            >
              <FastForward className="w-3 h-3 text-[#EA580C]" />
              Step
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="text-sm text-[#8A8A96] py-8 text-center">
              No orders yet. Ask Genie to place your first order!
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const stepIndex = ORDER_STEPS.findIndex(
                  (step) => step.status === order.status,
                );

                return (
                  <div
                    key={order.order_id}
                    className="rounded-xl border border-[#EAE3DC] p-3.5 bg-[#FFFCFA] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-[#8A8A96]">
                          {order.order_number}
                        </p>
                        <p className="text-sm font-bold text-[#1A1A1F]">
                          {order.restaurant.name}
                        </p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          order.status === 'CANCELLED'
                            ? 'bg-[#FEF2F2] text-[#B91C1C]'
                            : order.status === 'DELIVERED'
                              ? 'bg-[#ECFDF3] text-[#15803D]'
                              : 'bg-[#FFF3EB] text-[#EA580C]'
                        }`}
                      >
                        {order.status.replaceAll('_', ' ')}
                      </span>
                    </div>

                    {order.status !== 'CANCELLED' && (
                      <div className="flex items-center gap-1">
                        {ORDER_STEPS.map((step, index) => (
                          <div
                            key={step.status}
                            className={`h-1.5 flex-1 rounded-full ${
                              index <= stepIndex
                                ? 'bg-[#EA580C]'
                                : 'bg-[#EAE3DC]'
                            }`}
                            title={step.label}
                          />
                        ))}
                      </div>
                    )}

                    <div className="text-xs text-[#5B5B66] space-y-0.5">
                      {order.items.map((item, index) => (
                        <div
                          key={`${item.dish_id}-${index}`}
                          className="flex justify-between"
                        >
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                          <span>₹{item.line_total}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EAE3DC] gap-2">
                      <span className="text-xs font-bold text-[#1A1A1F]">
                        Total ₹{order.pricing.total} · ETA {order.eta_minutes}m
                      </span>

                      {order.cancellable && (
                        <button
                          type="button"
                          onClick={() => onCancel(order.order_id)}
                          className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setTrackingOrderId(order.order_id)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold py-2.5 transition-colors cursor-pointer"
                    >
                      <MapPin className="w-4 h-4" />
                      Track Order
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
}

export function McpSettingsModal({
  token,
  onClose,
}: {
  token: string | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: MCP_URL,
          headers: {
            Authorization: `Bearer ${
              token ? `${token.slice(0, 22)}...` : '<YOUR_BEARER_TOKEN>'
            }`,
          },
        },
      },
    },
    null,
    2,
  );

  const copyConfig = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            mcpServers: {
              'twiggy-genie': {
                url: MCP_URL,
                headers: {
                  Authorization: `Bearer ${token || '<YOUR_BEARER_TOKEN>'}`,
                },
              },
            },
          },
          null,
          2,
        ),
      );

      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ModalShell
      title="Connect Any AI Assistant via MCP"
      onClose={onClose}
    >
      <div className="space-y-4 text-xs text-[#5B5B66]">
        <p className="leading-relaxed">
          Twiggy Genie exposes a real remote{' '}
          <strong>Streamable HTTP MCP Server</strong> on{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#F7F3EF] text-[#1A1A1F]">
            {MCP_URL}
          </code>{' '}
          with 8 tools:
          <span className="block mt-1.5 font-mono text-[11px] text-[#1A1A1F]">
            search_restaurants · get_menu · add_to_cart · view_cart ·
            preview_order · place_order · track_order · cancel_order
          </span>
        </p>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-[#1A1A1F]">
              Claude Desktop / Cursor / MCP Inspector JSON
            </span>

            <button
              type="button"
              onClick={copyConfig}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F7F3EF] hover:bg-[#EAE3DC] text-[#1A1A1F] font-medium cursor-pointer"
            >
              {copied ? (
                <Check className="w-3 h-3 text-[#15803D]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              {copied ? 'Copied' : 'Copy full JSON'}
            </button>
          </div>

          <pre className="p-3 rounded-xl bg-[#1A1A1F] text-[#F8FAFC] text-[11px] overflow-x-auto leading-relaxed">
            {configSnippet}
          </pre>
        </div>

        <div className="rounded-xl bg-[#FFF8F3] border border-[#FCD9BD] p-3 flex items-start gap-2 text-[#9A3412]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#EA580C]" />
          <span>
            Every MCP request requires a valid Bearer token. Automated
            evaluators can mint fresh isolated tokens via{' '}
            <code className="font-mono">POST /api/eval/token</code>.
          </span>
        </div>
      </div>
    </ModalShell>
  );
}
