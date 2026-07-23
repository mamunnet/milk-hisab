import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  History,
  House,
  IndianRupee,
  Milk,
  PencilLine,
  X,
} from "lucide-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import { bn } from "date-fns/locale";

const STORAGE_KEY = "doodh-diary-v1";

const defaultState = {
  settings: {
    providerName: "রমেশ",
    quantity: 500,
    unit: "ml",
    price: 30,
  },
  entries: [],
  payments: [],
};

function loadInitialState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.settings?.providerName === "Ramesh") {
        parsed.settings.providerName = "রমেশ";
      }
      return parsed;
    }
  } catch {
    // Fall back to a clean diary if local storage is unavailable.
  }
  return defaultState;
}

const money = (value) =>
  new Intl.NumberFormat("bn-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

const bnNumber = (value) =>
  new Intl.NumberFormat("bn-BD", {
    maximumFractionDigits: 2,
  }).format(value);

const unitLabels = {
  ml: "মি.লি.",
  gm: "গ্রাম",
  L: "লিটার",
};

const unitLabel = (unit) => unitLabels[unit] || unit;
const toBnDigits = (value) =>
  String(value).replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)]);
const bnDate = (date, pattern) =>
  toBnDigits(format(date, pattern, { locale: bn }));

function App() {
  const [data, setData] = useState(loadInitialState);
  const [view, setView] = useState("today");
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [showDelivery, setShowDelivery] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const todayKey = format(new Date(), "yyyy-MM-dd");
  const todayEntry = data.entries.find((entry) => entry.date === todayKey);
  const unpaidEntries = data.entries.filter(
    (entry) => entry.status === "delivered" && !entry.paid,
  );
  const due = unpaidEntries.reduce((sum, entry) => sum + entry.price, 0);
  const firstDueDate = unpaidEntries.length
    ? unpaidEntries
        .map((entry) => entry.date)
        .sort((a, b) => a.localeCompare(b))[0]
    : null;

  const monthEntries = useMemo(
    () =>
      data.entries.filter((entry) =>
        isSameMonth(parseISO(entry.date), month),
      ),
    [data.entries, month],
  );
  const monthDelivered = monthEntries.filter(
    (entry) => entry.status === "delivered",
  );
  const monthTotal = monthDelivered.reduce(
    (sum, entry) => sum + entry.price,
    0,
  );

  function saveEntry(status, quantity = data.settings.quantity) {
    const factor = quantity / data.settings.quantity;
    const entry = {
      date: todayKey,
      status,
      quantity,
      price:
        status === "delivered"
          ? Math.round(data.settings.price * factor * 100) / 100
          : 0,
      paid: false,
    };
    setData((current) => ({
      ...current,
      entries: [
        ...current.entries.filter((item) => item.date !== todayKey),
        entry,
      ],
    }));
    setShowDelivery(false);
    setToast(
      status === "delivered"
        ? "আজকের গরুর দুধের হিসাব যোগ হয়েছে"
        : "আজ গরুর দুধ আসেনি বলে চিহ্নিত হয়েছে",
    );
  }

  function markPaid() {
    if (!unpaidEntries.length) return;
    const payment = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      amount: due,
      days: unpaidEntries.length,
      from: firstDueDate,
      to: unpaidEntries
        .map((entry) => entry.date)
        .sort((a, b) => a.localeCompare(b))
        .at(-1),
    };
    const unpaidDates = new Set(unpaidEntries.map((entry) => entry.date));
    setData((current) => ({
      ...current,
      entries: current.entries.map((entry) =>
        unpaidDates.has(entry.date) ? { ...entry, paid: true } : entry,
      ),
      payments: [payment, ...current.payments],
    }));
    setShowPayment(false);
    setToast(`${money(due)} পেমেন্টের হিসাব রাখা হয়েছে`);
  }

  function removeTodayEntry() {
    setData((current) => ({
      ...current,
      entries: current.entries.filter((entry) => entry.date !== todayKey),
    }));
    setToast("আজকের হিসাব মুছে ফেলা হয়েছে");
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <button className="brand" onClick={() => setView("today")}>
          <span className="brand-mark">
            <img src="/assets/doodh-khata-mark.png" alt="" />
          </span>
          <span>
            <strong>গরুর দুধের খাতা</strong>
            <small>ঘরের সহজ হিসাব</small>
          </span>
        </button>
        <button className="avatar" aria-label="সেটিংস খুলুন" onClick={() => setView("settings")}>
          র
        </button>
      </header>

      <main className="main-content">
        {view === "today" && (
          <TodayView
            settings={data.settings}
            due={due}
            unpaidEntries={unpaidEntries}
            firstDueDate={firstDueDate}
            todayEntry={todayEntry}
            recentEntries={data.entries}
            onAdd={() => setShowDelivery(true)}
            onSkip={() => saveEntry("skipped")}
            onEdit={() => setShowDelivery(true)}
            onRemove={removeTodayEntry}
            onPay={() => setShowPayment(true)}
            onHistory={() => setShowHistory(true)}
            onCalendar={() => setView("calendar")}
          />
        )}

        {view === "calendar" && (
          <CalendarView
            month={month}
            setMonth={setMonth}
            entries={monthEntries}
            delivered={monthDelivered.length}
            quantity={monthDelivered.reduce(
              (sum, entry) => sum + entry.quantity,
              0,
            )}
            unit={data.settings.unit}
            total={monthTotal}
            onBack={() => setView("today")}
          />
        )}

        {view === "settings" && (
          <SettingsView
            settings={data.settings}
            onBack={() => setView("today")}
            onSave={(settings) => {
              setData((current) => ({ ...current, settings }));
              setView("today");
              setToast("গরুর দুধের তথ্য আপডেট হয়েছে");
            }}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="প্রধান নেভিগেশন">
        <NavButton
          icon={House}
          label="আজ"
          active={view === "today"}
          onClick={() => setView("today")}
        />
        <button className="center-action" onClick={() => setShowDelivery(true)} aria-label="গরুর দুধের হিসাব যোগ করুন">
          <img src="/assets/doodh-khata-mark.png" alt="" />
          <span>যোগ</span>
        </button>
        <NavButton
          icon={CalendarDays}
          label="ক্যালেন্ডার"
          active={view === "calendar"}
          onClick={() => setView("calendar")}
        />
      </nav>

      {showDelivery && (
        <DeliverySheet
          settings={data.settings}
          current={todayEntry}
          onClose={() => setShowDelivery(false)}
          onSave={(quantity) => saveEntry("delivered", quantity)}
          onSkip={() => saveEntry("skipped")}
        />
      )}
      {showPayment && (
        <PaymentSheet
          amount={due}
          days={unpaidEntries.length}
          from={firstDueDate}
          onClose={() => setShowPayment(false)}
          onConfirm={markPaid}
        />
      )}
      {showHistory && (
        <HistorySheet
          payments={data.payments}
          onClose={() => setShowHistory(false)}
        />
      )}
      {toast && (
        <div className="toast">
          <CircleCheck size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

function TodayView({
  settings,
  due,
  unpaidEntries,
  firstDueDate,
  todayEntry,
  recentEntries,
  onAdd,
  onSkip,
  onEdit,
  onRemove,
  onPay,
  onHistory,
  onCalendar,
}) {
  const recent = [...recentEntries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  return (
    <section className="page enter">
      <div className="date-kicker">
        <span className="live-dot" />
        {bnDate(new Date(), "EEEE, d MMMM")}
      </div>

      <div className="welcome-row">
        <div>
          <p className="eyebrow">রোজকার হিসাব</p>
          <h1>গরুর দুধের হিসাব,<br />এবার থাকবে মনে।</h1>
        </div>
        <div className="provider-stamp">
          <span>ঘোষের নাম</span>
          <strong>{settings.providerName}</strong>
          <small>{bnNumber(settings.quantity)} {unitLabel(settings.unit)} · {money(settings.price)}</small>
        </div>
      </div>

      <section className="due-card">
        <div className="due-top">
          <div>
            <span className="card-label">বর্তমান বাকি</span>
            <div className="due-amount">{money(due)}</div>
          </div>
          <div className="days-pill">
            <Clock3 size={16} />
            {bnNumber(unpaidEntries.length)} দিন
          </div>
        </div>
        <div className="due-meta">
          {firstDueDate ? (
            <>
              <span>{bnDate(parseISO(firstDueDate), "d MMM")} থেকে হিসাব</span>
              <span>প্রতিদিন {bnNumber(settings.quantity)} {unitLabel(settings.unit)}</span>
            </>
          ) : (
            <span>কোনো বাকি নেই—সব পরিশোধ হয়েছে!</span>
          )}
        </div>
        <button className="pay-button" onClick={onPay} disabled={!due}>
          <IndianRupee size={18} />
          {due ? `${money(due)} পরিশোধ করুন` : "সব পরিশোধ"}
          <ChevronRight size={19} />
        </button>
        <button className="history-link" onClick={onHistory}>
          <History size={15} /> পেমেন্টের ইতিহাস
        </button>
        <img
          className="due-watermark"
          src="/assets/doodh-khata-mark.png"
          alt=""
          aria-hidden="true"
        />
      </section>

      <section className="today-card">
        <div className="section-heading">
          <div>
            <span className="section-number">০১</span>
            <h2>আজকের গরুর দুধ</h2>
          </div>
          <span className={`status-chip ${todayEntry ? todayEntry.status : "pending"}`}>
            {todayEntry?.status === "delivered"
              ? "হিসাব হয়েছে"
              : todayEntry?.status === "skipped"
                ? "গরুর দুধ আসেনি"
                : "অপেক্ষায়"}
          </span>
        </div>

        {!todayEntry ? (
          <div className="empty-delivery">
            <figure className="milk-art-frame">
              <img
                src="/assets/milk-still-life.png"
                alt="গরুর দুধের ক্যান, বোতল ও গামছা"
              />
              <figcaption>
                {bnNumber(settings.quantity)} {unitLabel(settings.unit)}
              </figcaption>
            </figure>
            <div className="empty-copy">
              <h3>আজ গরুর দুধ এসেছে?</h3>
              <p>একটি ট্যাপেই আজকের হিসাব রাখা হবে।</p>
              <button className="primary-action" onClick={onAdd}>
                <Check size={19} /> হ্যাঁ, গরুর দুধ যোগ করুন
              </button>
              <button className="text-action" onClick={onSkip}>
                আজ গরুর দুধ আসেনি
              </button>
            </div>
          </div>
        ) : (
          <div className={`recorded-delivery ${todayEntry.status}`}>
            <div className="record-icon">
              {todayEntry.status === "delivered" ? <Check size={25} /> : <X size={25} />}
            </div>
            <div>
              <h3>
                {todayEntry.status === "delivered"
                  ? `${bnNumber(todayEntry.quantity)} ${unitLabel(settings.unit)} গরুর দুধ নেওয়া হয়েছে`
                  : "আজ গরুর দুধ আসেনি"}
              </h3>
              <p>
                {todayEntry.status === "delivered"
                  ? `বর্তমান বাকিতে ${money(todayEntry.price)} যোগ হয়েছে`
                  : "কোনো টাকা যোগ হয়নি"}
              </p>
            </div>
            <button className="icon-button" onClick={onEdit} aria-label="আজকের হিসাব সম্পাদনা করুন">
              <PencilLine size={18} />
            </button>
            <button className="icon-button subtle" onClick={onRemove} aria-label="আজকের হিসাব মুছুন">
              <X size={18} />
            </button>
          </div>
        )}
      </section>

      <section className="recent-section">
        <div className="section-heading">
          <div>
            <span className="section-number">০২</span>
            <h2>সাম্প্রতিক দিন</h2>
          </div>
          <button className="view-all" onClick={onCalendar}>
            ক্যালেন্ডার দেখুন <ChevronRight size={16} />
          </button>
        </div>
        <div className="entry-list">
          {recent.length ? recent.map((entry) => (
            <EntryRow key={entry.date} entry={entry} unit={settings.unit} />
          )) : (
            <p className="empty-list">গরুর দুধ নেওয়ার আগের হিসাব এখানে দেখা যাবে।</p>
          )}
        </div>
      </section>
    </section>
  );
}

function EntryRow({ entry, unit }) {
  const date = parseISO(entry.date);
  return (
    <div className="entry-row">
      <div className={`entry-icon ${entry.status}`}>
        {entry.status === "delivered" ? <Milk size={18} /> : <X size={18} />}
      </div>
      <div className="entry-date">
        <strong>
          {isSameDay(date, new Date()) ? "আজ" : bnDate(date, "EEEE")}
        </strong>
        <span>{bnDate(date, "d MMMM")}</span>
      </div>
      <div className="entry-detail">
        <strong>
          {entry.status === "delivered"
            ? `${bnNumber(entry.quantity)} ${unitLabel(unit)}`
            : "গরুর দুধ আসেনি"}
        </strong>
        <span>
          {entry.status === "delivered"
            ? entry.paid
              ? "পরিশোধিত"
              : "বাকি"
            : "বাদ গেছে"}
        </span>
      </div>
      <div className="entry-price">
        {entry.status === "delivered" ? money(entry.price) : "—"}
      </div>
    </div>
  );
}

function CalendarView({
  month,
  setMonth,
  entries,
  delivered,
  quantity,
  unit,
  total,
  onBack,
}) {
  const days = eachDayOfInterval({
    start: startOfMonth(month),
    end: endOfMonth(month),
  });
  const firstDayOffset = (startOfMonth(month).getDay() + 6) % 7;
  const entryMap = new Map(entries.map((entry) => [entry.date, entry]));

  return (
    <section className="page enter">
      <PageHeader title="মাসের খাতা" subtitle="এক নজরে প্রতিদিনের গরুর দুধের হিসাব" onBack={onBack} />
      <div className="calendar-card">
        <div className="month-switcher">
          <button onClick={() => setMonth(subMonths(month, 1))} aria-label="আগের মাস">
            <ChevronLeft />
          </button>
          <div>
            <strong>{bnDate(month, "MMMM")}</strong>
            <span>{bnDate(month, "yyyy")}</span>
          </div>
          <button onClick={() => setMonth(addMonths(month, 1))} aria-label="পরের মাস">
            <ChevronRight />
          </button>
        </div>
        <div className="weekday-grid">
          {["সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি", "রবি"].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {Array.from({ length: firstDayOffset }).map((_, index) => (
            <div key={`blank-${index}`} />
          ))}
          {days.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const entry = entryMap.get(key);
            return (
              <div
                key={key}
                className={`calendar-day ${entry?.status || ""} ${
                  isSameDay(day, new Date()) ? "today" : ""
                }`}
                title={
                  entry?.status === "delivered"
                    ? `${bnNumber(entry.quantity)} ${unitLabel(unit)} · ${money(entry.price)}`
                    : entry?.status === "skipped"
                      ? "গরুর দুধ আসেনি"
                      : "কোনো হিসাব নেই"
                }
              >
                <span>{bnDate(day, "d")}</span>
                {entry && (
                  <i>
                    {entry.status === "delivered" ? (
                      entry.paid ? <Check size={11} /> : <Milk size={11} />
                    ) : (
                      <X size={11} />
                    )}
                  </i>
                )}
              </div>
            );
          })}
        </div>
        <div className="calendar-legend">
          <span><i className="legend-dot delivered" /> গরুর দুধ এসেছে</span>
          <span><i className="legend-dot skipped" /> গরুর দুধ আসেনি</span>
          <span><i className="legend-ring" /> আজ</span>
        </div>
      </div>

      <div className="month-summary">
        <span className="card-label">মাসের সারাংশ</span>
        <div className="summary-grid">
          <div>
            <small>গরুর দুধের দিন</small>
            <strong>{bnNumber(delivered)}</strong>
          </div>
          <div>
            <small>মোট পরিমাণ</small>
            <strong>
              {unit === "ml" && quantity >= 1000
                ? `${bnNumber(quantity / 1000)} লিটার`
                : `${bnNumber(quantity)} ${unitLabel(unit)}`}
            </strong>
          </div>
          <div>
            <small>মোট মূল্য</small>
            <strong>{money(total)}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}

function SettingsView({ settings, onBack, onSave }) {
  const [form, setForm] = useState(settings);
  return (
    <section className="page enter">
      <PageHeader
        title="গরুর দুধের বিবরণ"
        subtitle="ঘোষের নাম, দৈনিক পরিমাণ ও দাম পরিবর্তন করুন"
        onBack={onBack}
      />
      <form
        className="settings-card"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            ...form,
            quantity: Number(form.quantity),
            price: Number(form.price),
          });
        }}
      >
        <label>
          <span>ঘোষের নাম</span>
          <input
            value={form.providerName}
            onChange={(event) => setForm({ ...form, providerName: event.target.value })}
            required
          />
        </label>
        <div className="form-row">
          <label>
            <span>প্রতিদিনের পরিমাণ</span>
            <input
              type="number"
              min="1"
              value={form.quantity}
              onChange={(event) => setForm({ ...form, quantity: event.target.value })}
              required
            />
          </label>
          <label>
            <span>একক</span>
            <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })}>
              <option value="ml">মি.লি.</option>
              <option value="gm">গ্রাম</option>
              <option value="L">লিটার</option>
            </select>
          </label>
        </div>
        <label>
          <span>প্রতিদিনের দাম (₹)</span>
          <input
            type="number"
            min="0"
            step="0.5"
            value={form.price}
            onChange={(event) => setForm({ ...form, price: event.target.value })}
            required
          />
        </label>
        <div className="price-preview">
          <Milk size={22} />
          <span>এক দিনের গরুর দুধ</span>
          <strong>{money(Number(form.price) || 0)}</strong>
        </div>
        <button className="primary-action full" type="submit">
          <Check size={19} /> তথ্য সংরক্ষণ করুন
        </button>
      </form>
      <p className="storage-note">
        আপনার হিসাব শুধু এই ডিভাইসেই সংরক্ষিত থাকবে। কোনো অ্যাকাউন্ট বা ইন্টারনেট লাগবে না।
      </p>
    </section>
  );
}

function PageHeader({ title, subtitle, onBack }) {
  return (
    <div className="page-header">
      <button className="back-button" onClick={onBack} aria-label="ফিরে যান">
        <ArrowLeft size={20} />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function NavButton({ icon: Icon, label, active, onClick }) {
  return (
    <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick}>
      <Icon size={21} />
      <span>{label}</span>
    </button>
  );
}

function Sheet({ title, subtitle, onClose, children }) {
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true">
      <button className="sheet-backdrop" onClick={onClose} aria-label="বন্ধ করুন" />
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DeliverySheet({ settings, current, onClose, onSave, onSkip }) {
  const [quantity, setQuantity] = useState(
    current?.status === "delivered" ? current.quantity : settings.quantity,
  );
  const presets = Array.from(
    new Set([settings.quantity / 2, settings.quantity, settings.quantity * 2]),
  ).filter((value) => value > 0);
  const price = Math.round((settings.price * quantity / settings.quantity) * 100) / 100;

  return (
    <Sheet title="আজকের গরুর দুধ" subtitle={bnDate(new Date(), "EEEE, d MMMM")} onClose={onClose}>
      <div className="quantity-picker">
        <span>কতটা গরুর দুধ এসেছে?</span>
        <div className="preset-grid">
          {presets.map((value) => (
            <button
              key={value}
              className={quantity === value ? "active" : ""}
              onClick={() => setQuantity(value)}
            >
              <strong>{bnNumber(value)}</strong>
              <small>{unitLabel(settings.unit)}</small>
            </button>
          ))}
        </div>
        <label className="custom-quantity">
          <span>নিজের মতো পরিমাণ লিখুন</span>
          <div>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
            />
            <b>{unitLabel(settings.unit)}</b>
          </div>
        </label>
        <div className="calculation-line">
          <span>বাকিতে যোগ হবে</span>
          <strong>{money(price)}</strong>
        </div>
      </div>
      <button className="primary-action full" onClick={() => onSave(quantity)} disabled={!quantity}>
        <Check size={19} /> গরুর দুধের হিসাব যোগ করুন
      </button>
      <button className="skip-action" onClick={onSkip}>
        <X size={17} /> আজ গরুর দুধ আসেনি
      </button>
    </Sheet>
  );
}

function PaymentSheet({ amount, days, from, onClose, onConfirm }) {
  return (
    <Sheet title="গরুর দুধের বিল পরিশোধ" subtitle="এতে বর্তমান সব বাকি মিটে যাবে" onClose={onClose}>
      <div className="payment-hero">
        <span>আপনি পরিশোধ করছেন</span>
        <strong>{money(amount)}</strong>
        <p>
          {bnNumber(days)} দিনের গরুর দুধ
          {from ? ` · ${bnDate(parseISO(from), "d MMM")} থেকে` : ""}
        </p>
      </div>
      <div className="payment-note">
        <CircleCheck size={19} />
        <p>
          বাকি থাকা {bnNumber(days)} দিনের হিসাব পরিশোধিত বলে চিহ্নিত হবে।
        </p>
      </div>
      <button className="primary-action full" onClick={onConfirm}>
        <Check size={19} /> পেমেন্ট নিশ্চিত করুন
      </button>
      <button className="skip-action" onClick={onClose}>বাতিল করুন</button>
    </Sheet>
  );
}

function HistorySheet({ payments, onClose }) {
  return (
    <Sheet title="পেমেন্টের ইতিহাস" subtitle="পরিশোধ করা সব গরুর দুধের বিল" onClose={onClose}>
      <div className="history-list">
        {payments.length ? payments.map((payment) => (
          <div className="history-row" key={payment.id}>
            <div className="entry-icon delivered">
              <Check size={18} />
            </div>
            <div>
              <strong>{bnDate(new Date(payment.date), "d MMMM yyyy")}</strong>
              <span>{bnNumber(payment.days)} দিনের গরুর দুধের বিল পরিশোধিত</span>
            </div>
            <b>{money(payment.amount)}</b>
          </div>
        )) : (
          <div className="history-empty">
            <History size={32} />
            <h3>এখনও কোনো পেমেন্ট নেই</h3>
            <p>পরিশোধ করা বিলের হিসাব এখানে থাকবে।</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default App;
