'use client';

import { useEffect, useState } from 'react';
import { useAppLanguage } from '@/lib/appSettings';
import type { StudentRecord } from '@/lib/campusData';

type CanteenCategory = 'all' | 'meal' | 'snack' | 'drink';

interface CanteenItem {
  id: string;
  nameEn: string;
  nameBn: string;
  category: Exclude<CanteenCategory, 'all'>;
  priceTk: number;
  prepTime: string;
  noteEn: string;
  noteBn: string;
}

interface CanteenOrder {
  id: string;
  itemName: string;
  priceTk: number;
  tokenNo: string;
  status: 'Preparing' | 'Ready';
  orderedAt: string;
}

interface StudentCanteenProps {
  student: StudentRecord;
}

const CANTEEN_MENU: CanteenItem[] = [
  {
    id: 'can-1',
    nameEn: 'AFMC Balanced Lunch Set',
    nameBn: 'AFMC ব্যালেন্সড লাঞ্চ সেট',
    category: 'meal',
    priceTk: 85,
    prepTime: '10 min',
    noteEn: 'Steamed rice, chicken curry, dal & salad',
    noteBn: 'ভাত, চিকেন কারি, ডাল ও সালাদ',
  },
  {
    id: 'can-2',
    nameEn: 'Chicken Khichuri & Boiled Egg',
    nameBn: 'চিকেন খিচুড়ি ও ডিম',
    category: 'meal',
    priceTk: 75,
    prepTime: '8 min',
    noteEn: 'Warm cadet canteen favorite',
    noteBn: 'গরম ভুনা খিচুড়ি ও সেদ্ধ ডিম',
  },
  {
    id: 'can-3',
    nameEn: 'Special Morog Polao',
    nameBn: 'স্পেশাল মোরগ পোলাও',
    category: 'meal',
    priceTk: 135,
    prepTime: '12 min',
    noteEn: 'Friday & clinical duty special platter',
    noteBn: 'ক্লিনিক্যাল ডিউটি স্পেশাল প্ল্যাটার',
  },
  {
    id: 'can-4',
    nameEn: 'Grilled Chicken Club Sandwich',
    nameBn: 'গ্রিলড চিকেন স্যান্ডউইচ',
    category: 'snack',
    priceTk: 60,
    prepTime: '5 min',
    noteEn: 'Whole wheat toast with light mayo',
    noteBn: 'হোল হুইট টোস্ট ও গ্রিলড চিকেন',
  },
  {
    id: 'can-5',
    nameEn: 'Fruit Bowl & Probiotic Yogurt',
    nameBn: 'ফ্রুট বোল ও দই',
    category: 'snack',
    priceTk: 65,
    prepTime: '4 min',
    noteEn: 'Fresh seasonal fruits + sweet curd',
    noteBn: 'মৌসুমি ফল ও তাজা দই',
  },
  {
    id: 'can-6',
    nameEn: 'Fresh Lemon Mint / Masala Tea',
    nameBn: 'লেমন মিন্ট / দুধ চা',
    category: 'drink',
    priceTk: 25,
    prepTime: '3 min',
    noteEn: 'Chilled citrus refresher or hot tea',
    noteBn: 'ঠান্ডা লেবুর শরবত অথবা গরম চা',
  },
];

/**
 * Interactive Student Canteen & Mess Portal:
 * - Pre-order meals with instant pickup token & Mess Wallet deduction
 * - Daily Dorm Meal (Breakfast / Lunch / Dinner) reservation toggles
 * - Bilingual English & বাংলা support
 */
export default function StudentCanteen({ student }: StudentCanteenProps) {
  const [lang] = useAppLanguage();
  const bn = lang === 'bn';
  const storageKey = `afmc_canteen_v1_${student.id.toLowerCase()}`;

  const [category, setCategory] = useState<CanteenCategory>('all');
  const [walletTk, setWalletTk] = useState(2500);
  const [orders, setOrders] = useState<CanteenOrder[]>([]);
  const [meals, setMeals] = useState({ breakfast: true, lunch: true, dinner: false });
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          walletTk?: number;
          orders?: CanteenOrder[];
          meals?: { breakfast: boolean; lunch: boolean; dinner: boolean };
        };
        if (typeof parsed.walletTk === 'number') setWalletTk(parsed.walletTk);
        if (Array.isArray(parsed.orders)) setOrders(parsed.orders);
        if (parsed.meals) setMeals(parsed.meals);
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  function persistState(
    nextWallet: number,
    nextOrders: CanteenOrder[],
    nextMeals: { breakfast: boolean; lunch: boolean; dinner: boolean }
  ) {
    setWalletTk(nextWallet);
    setOrders(nextOrders);
    setMeals(nextMeals);
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ walletTk: nextWallet, orders: nextOrders, meals: nextMeals })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function handlePlaceOrder(item: CanteenItem) {
    if (walletTk < item.priceTk) {
      setFeedback(
        bn
          ? 'ক্যান্টিন কার্ডে পর্যাপ্ত ব্যালেন্স নেই।'
          : 'Insufficient balance in your Cadet Canteen wallet.'
      );
      return;
    }

    const tokenNo = `#CAN-${Math.floor(100 + Math.random() * 899)}`;
    const newOrder: CanteenOrder = {
      id: `ord-${Date.now()}`,
      itemName: bn ? item.nameBn : item.nameEn,
      priceTk: item.priceTk,
      tokenNo,
      status: 'Preparing',
      orderedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextOrders = [newOrder, ...orders].slice(0, 8);
    const nextWallet = walletTk - item.priceTk;
    persistState(nextWallet, nextOrders, meals);
    setFeedback(
      bn
        ? `${item.nameBn} অর্ডার সম্পন্ন! টোকেন: ${tokenNo}`
        : `Order placed for ${item.nameEn}! Pickup Token: ${tokenNo}`
    );
  }

  function toggleMealSlot(slot: 'breakfast' | 'lunch' | 'dinner') {
    const nextMeals = { ...meals, [slot]: !meals[slot] };
    persistState(walletTk, orders, nextMeals);
  }

  function markOrderReady(orderId: string) {
    const nextOrders = orders.map((o) =>
      o.id === orderId ? { ...o, status: 'Ready' as const } : o
    );
    persistState(walletTk, nextOrders, meals);
  }

  const visibleItems = CANTEEN_MENU.filter(
    (item) => category === 'all' || item.category === category
  );

  return (
    <div className="admin-stack">
      {/* Canteen Wallet & Daily Timing Hero */}
      <section className="panel-card">
        <div className="student-portal-top">
          <h2 className="panel-title">
            {bn ? 'ক্যাডেট ক্যান্টিন' : 'Canteen & Mess'}
          </h2>
          <div className="canteen-wallet-badge">
            <span>{bn ? 'ব্যালেন্স' : 'Balance'}</span>
            <strong>৳ {walletTk}</strong>
          </div>
        </div>

        {/* Daily Dorm Mess Reservation */}
        <div className="meal-toggle-block">
          <span className="parent-label">
            {bn ? 'আজকের ডর্ম মেস রিজার্ভেশন:' : "Today's Mess Meal Booking:"}
          </span>
          <div className="meal-toggle-row">
            <button
              type="button"
              className={`filter-pill ${meals.breakfast ? 'is-active' : ''}`}
              onClick={() => toggleMealSlot('breakfast')}
            >
              {bn ? 'সকালের নাশতা' : 'Breakfast'} {meals.breakfast ? '✔' : ''}
            </button>
            <button
              type="button"
              className={`filter-pill ${meals.lunch ? 'is-active' : ''}`}
              onClick={() => toggleMealSlot('lunch')}
            >
              {bn ? 'দুপুরের খাবার' : 'Lunch'} {meals.lunch ? '✔' : ''}
            </button>
            <button
              type="button"
              className={`filter-pill ${meals.dinner ? 'is-active' : ''}`}
              onClick={() => toggleMealSlot('dinner')}
            >
              {bn ? 'রাতের খাবার' : 'Dinner'} {meals.dinner ? '✔' : ''}
            </button>
          </div>
        </div>
      </section>

      {/* Active Token Orders */}
      {orders.length > 0 && (
        <section className="panel-card">
          <div className="panel-header">
            <h3 className="panel-title">
              {bn ? 'সাম্প্রতিক ক্যান্টিন অর্ডার' : 'Active Canteen Tokens'}
            </h3>
          </div>
          <div className="ops-list">
            {orders.map((ord) => (
              <div key={ord.id} className="ops-row-card">
                <div className="ops-row-top">
                  <div>
                    <strong>
                      {ord.tokenNo} · {ord.itemName}
                    </strong>
                    <span className="doc-meta-line">
                      ৳ {ord.priceTk} · {ord.orderedAt}
                    </span>
                  </div>
                  <div className="bar-actions">
                    <span
                      className={`status-pill ${
                        ord.status === 'Ready' ? 'badge-success' : 'badge-pending'
                      }`}
                    >
                      {ord.status === 'Ready'
                        ? bn
                          ? 'প্রস্তুত ✔'
                          : 'Ready ✔'
                        : bn
                          ? 'প্রস্তুত হচ্ছে'
                          : 'Preparing'}
                    </span>
                    {ord.status === 'Preparing' && (
                      <button
                        type="button"
                        className="btn-outline-sm"
                        onClick={() => markOrderReady(ord.id)}
                      >
                        {bn ? 'পিকআপ ✔' : 'Collect'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Menu & Pre-order */}
      <section className="panel-card">
        <div className="panel-header">
          <h3 className="panel-title">
            {bn ? 'ক্যান্টিন মেনু' : 'Menu'}
          </h3>
          <div className="filter-pills">
            {(['all', 'meal', 'snack', 'drink'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${category === cat ? 'is-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat === 'all'
                  ? bn
                    ? 'সব খাবার'
                    : 'All'
                  : cat === 'meal'
                    ? bn
                      ? 'মূল খাবার'
                      : 'Meals'
                    : cat === 'snack'
                      ? bn
                        ? 'নাশতা'
                        : 'Snacks'
                      : bn
                        ? 'পানীয়'
                        : 'Drinks'}
              </button>
            ))}
          </div>
        </div>

        {feedback ? <p className="doc-feedback">{feedback}</p> : null}

        <div className="canteen-menu-grid">
          {visibleItems.map((item) => (
            <article key={item.id} className="canteen-item-card">
              <div className="ops-row-top">
                <div>
                  <strong>{bn ? item.nameBn : item.nameEn}</strong>
                  <span className="doc-meta-line">
                    {bn ? item.noteBn : item.noteEn} · {item.prepTime}
                  </span>
                </div>
                <strong className="canteen-price-tag">৳ {item.priceTk}</strong>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => handlePlaceOrder(item)}
              >
                {bn ? 'অর্ডার করুন' : 'Order Now'}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
