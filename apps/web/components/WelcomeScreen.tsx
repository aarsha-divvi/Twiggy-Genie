
'use client';

import { ArrowUpRight, Flame, Leaf, Salad, Sparkles, Timer } from 'lucide-react';

interface Props {
  onPickPrompt: (prompt: string) => void;
  userCity?: string;
}

function getMealPeriodSuggestion(): { label: string; prompt: string } {
  const hour = new Date().getHours();

  if (hour >= 6 && hour < 11) {
    return {
      label: 'Breakfast pick',
      prompt: 'Find a light South Indian breakfast under ₹250',
    };
  }

  if (hour >= 11 && hour < 16) {
    return {
      label: 'Lunch pick',
      prompt: 'Find spicy vegetarian food under ₹300 that arrives in 30 minutes',
    };
  }

  if (hour >= 16 && hour < 19) {
    return {
      label: 'Snack pick',
      prompt: 'Find street food or dessert under ₹200',
    };
  }

  return {
    label: 'Dinner pick',
    prompt: 'I want something healthy for dinner under ₹350',
  };
}

const SUGGESTIONS = [
  {
    icon: Flame,
    text: 'Find spicy vegetarian food under ₹300.',
    tag: 'Fast & spicy',
  },
  {
    icon: Leaf,
    text: 'Find Jain-friendly restaurants near me.',
    tag: 'Strict Jain',
  },
  {
    icon: Salad,
    text: 'I want something healthy for dinner.',
    tag: 'Light meal',
  },
  {
    icon: Timer,
    text: 'Find food that arrives within 30 minutes.',
    tag: 'Quick ETA',
  },
  {
    icon: Sparkles,
    text: 'Order my usual meal.',
    tag: 'Memory',
  },
];

const FEATURE_CARDS = [
  {
    image: '/images/biryani.jpg',
    title: 'Royal Biryani',
    prompt: 'Find biryani under ₹350 near me',
  },
  {
    image: '/images/dosa.jpg',
    title: 'South Indian Classics',
    prompt: 'Find crispy masala dosa under ₹300',
  },
  {
    image: '/images/healthy.jpg',
    title: 'Healthy Bowls',
    prompt: 'I want something healthy for dinner',
  },
];

export function WelcomeScreen({ onPickPrompt, userCity }: Props) {
  const mealTip = getMealPeriodSuggestion();

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 animate-fade-in-up">
      <div className="text-center mb-7">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF3EB] border border-[#FCD9BD] text-[#EA580C] flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-6 h-6" />
        </div>

        <h2 className="text-3xl font-extrabold tracking-tight text-[#1A1A1F]">
          Hi! I&apos;m Genie 👋
        </h2>

        <p className="text-sm text-[#5B5B66] mt-2 max-w-md mx-auto leading-relaxed">
          Your personal AI food-ordering assistant. Tell me what you&apos;re craving
          {userCity ? ` in ${userCity}` : ''}, and I&apos;ll help you find food,
          check your preferences, and prepare your order.
        </p>

        <button
          type="button"
          onClick={() => onPickPrompt(mealTip.prompt)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFF3EB] hover:bg-[#FFE6D5] border border-[#FCD9BD] text-[#C2410C] text-xs font-semibold px-3.5 py-1.5 transition-colors cursor-pointer"
        >
          <span>{mealTip.label}:</span>
          <span className="font-normal text-[#1A1A1F]">
            {mealTip.prompt}
          </span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Curated food cards */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {FEATURE_CARDS.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => onPickPrompt(card.prompt)}
            className="group relative rounded-2xl overflow-hidden border border-[#EAE3DC] bg-white shadow-xs hover:shadow-md transition-all text-left cursor-pointer"
          >
            <div className="aspect-[16/10] overflow-hidden bg-[#F7F3EF]">
              <img
                src={card.image}
                alt={card.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>

            <div className="px-2.5 py-2 flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-[#1A1A1F] truncate">
                {card.title}
              </span>
              <ArrowUpRight className="w-3 h-3 text-[#8A8A96] group-hover:text-[#EA580C] shrink-0" />
            </div>
          </button>
        ))}
      </div>

      {/* Suggested prompts */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A96] px-1">
          Try asking
        </p>

        <div className="grid sm:grid-cols-2 gap-2">
          {SUGGESTIONS.map((suggestion) => {
            const Icon = suggestion.icon;

            return (
              <button
                key={suggestion.text}
                type="button"
                onClick={() => onPickPrompt(suggestion.text)}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#EAE3DC] bg-white hover:border-[#FDBA74] hover:bg-[#FFFBF7] text-left transition-all cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-[#F7F3EF] group-hover:bg-[#FFF3EB] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#5B5B66] group-hover:text-[#EA580C]" />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1A1A1F] leading-snug">
                    {suggestion.text}
                  </p>
                  <p className="text-[10px] text-[#8A8A96] mt-0.5">
                    {suggestion.tag}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
