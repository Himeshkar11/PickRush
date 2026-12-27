import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AlertCircle, CalendarDays, Check, ChevronLeft, ChevronRight, Package, TrendingUp } from 'lucide-react';
import {
  getCalendarMonth,
  getDashboardReminders,
  getDashboardSummary,
  getLowStock,
  getOrderDetails,
  getOrders,
  getSalesByDay,
  getTrendingProducts,
  markCustomerOrderDelivered,
} from '../services/dashboardService.js';

const TIME_ZONE = 'Asia/Kolkata';

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value, options = { dateStyle: 'medium' }) {
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone: TIME_ZONE }).format(new Date(value));
}

function formatDateTime(value) {
  return formatDate(value, { dateStyle: 'medium', timeStyle: 'short' });
}

function istDateOnly(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(dateOnly, amount) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function startOfWeek(dateOnly) {
  const day = new Date(`${dateOnly}T00:00:00.000Z`).getUTCDay();
  return addDays(dateOnly, -((day + 6) % 7));
}

function monthOf(dateOnly) {
  return dateOnly.slice(0, 7);
}

function monthStart(month) {
  return `${month}-01`;
}

function shiftMonth(month, amount) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + amount, 1)).toISOString().slice(0, 7);
}

function daysInMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

function getMonthCells(month) {
  const firstWeekday = new Date(`${month}-01T00:00:00.000Z`).getUTCDay();
  const count = daysInMonth(month);
  return [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  ];
}

function dateLabel(dateOnly, options = { day: 'numeric', month: 'short' }) {
  return formatDate(`${dateOnly}T12:00:00.000Z`, options);
}

function emptySummary() {
  return { sales: 0, cost: 0, profit: 0, orderCount: 0 };
}

function SummaryCard({ label, summary }) {
  return (
    <article className="surface-panel dashboard-summary-card" tabIndex={0}>
      <p className="eyebrow">{label}</p>
      <strong className="dashboard-summary-sales">{formatCurrency(summary.sales)}</strong>
      <dl>
        <div><dt>Cost</dt><dd>{formatCurrency(summary.cost)}</dd></div>
        <div><dt>Profit</dt><dd>{formatCurrency(summary.profit)}</dd></div>
        <div><dt>Orders</dt><dd>{summary.orderCount}</dd></div>
      </dl>
    </article>
  );
}

function OrderDetailsDialog({ order, loading, error, updatingDelivery, onClose, onMarkDelivered }) {
  return (
    <div className="modal-backdrop dashboard-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="confirm-modal dashboard-order-detail" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
        <div className="modal-heading">
          <div><p className="eyebrow">ORDER DETAILS</p><h2 id="order-detail-title">Customer order</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close order details">×</button>
        </div>
        {loading && <p className="subtle-copy">Loading order details…</p>}
        {error && <p className="form-message error-message" role="alert">{error}</p>}
        {order && (
          <>
            <div className="dashboard-customer-detail">
              <p><span>Customer</span><strong>{order.customerName}</strong></p>
              <p><span>Phone</span><strong>{order.phone}</strong></p>
              <p><span>Address</span><strong>{order.address}</strong></p>
              <p><span>Placed</span><strong>{formatDateTime(order.createdAt)}</strong></p>
            </div>
            <div className="dashboard-detail-delivery">
              {order.deliveryStatus === 'delivered'
                ? <span className="delivered-status">✓ Delivered</span>
                : <span className="delivery-badge">To be delivered</span>}
              {order.deliveryStatus !== 'delivered' && (
                <button type="button" className="button button-outline" disabled={updatingDelivery} onClick={() => onMarkDelivered(order._id)}>
                  {updatingDelivery ? 'Saving…' : 'Mark delivered'}
                </button>
              )}
            </div>
            <div className="order-items-scroll">
              {order.items.map((item, index) => (
                <div className="review-row" key={`${item.productId}-${item.sizeGrams}-${index}`}>
                  <div>
                    <strong>{item.productName} · {item.sizeGrams}g × {item.quantity}</strong>
                    <span lang="te" className="review-telugu">{item.teluguName}</span>
                  </div>
                  <strong>{formatCurrency(item.lineTotal)}</strong>
                </div>
              ))}
            </div>
            <div className="dashboard-detail-totals">
              <p><span>Total</span><strong>{formatCurrency(order.totalCustomerCost)}</strong></p>
              <p><span>Profit</span><strong>{formatCurrency(order.totalProfit)}</strong></p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function OrdersTable({
  orders,
  page,
  pages,
  onPageChange,
  onOpenOrder,
  onMarkDelivered,
  updatingDelivery,
  emptyText = 'No orders in this range.',
}) {
  if (!orders.length) return <div className="dashboard-empty">{emptyText}</div>;
  return (
    <>
      <div className="dashboard-table-wrap">
        <table className="dashboard-orders-table">
          <thead><tr><th>Customer</th><th>Total</th><th>Date &amp; time</th><th>Items</th><th>Profit</th><th>Delivery</th></tr></thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id} onClick={() => onOpenOrder(order._id)} tabIndex="0"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onOpenOrder(order._id);
                  }
                }}>
                <td><button type="button" className="dashboard-table-link" onClick={(event) => {
                  event.stopPropagation();
                  onOpenOrder(order._id);
                }}>{order.customerName}</button></td>
                <td>{formatCurrency(order.totalCustomerCost)}</td>
                <td>{formatDateTime(order.createdAt)}</td>
                <td>{order.itemCount}</td>
                <td>{formatCurrency(order.totalProfit)}</td>
                <td>
                  {order.deliveryStatus === 'delivered'
                    ? <span className="delivered-status"><Check size={14} />Delivered</span>
                    : <button type="button" className="delivery-action" disabled={updatingDelivery === order._id} onClick={(event) => {
                      event.stopPropagation();
                      onMarkDelivered(order._id);
                    }}>{updatingDelivery === order._id ? 'Saving…' : 'Mark delivered'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dashboard-pagination">
        <span>Page {page} of {pages}</span>
        <div>
          <button type="button" className="button button-outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
          <button type="button" className="button button-outline" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</button>
        </div>
      </div>
    </>
  );
}

function dateInKolkata(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function CalendarPanel({
  month,
  calendar,
  selectedDate,
  dayOrders,
  dayOrdersLoading,
  pendingStockOrders,
  updatingDelivery,
  onMonthChange,
  onSelectDate,
  onOpenOrder,
  onMarkDelivered,
  onReceiveStockArrival,
}) {
  const cells = getMonthCells(month);
  const daysByDate = new Map((calendar?.days || []).map((day) => [day.date, day]));
  const stockArrivalsByDate = new Map();
  for (const order of pendingStockOrders) {
    if (order.status !== 'pending') continue;
    const expectedArrival = new Date(order.expectedArrivalAt);
    if (!Number.isFinite(expectedArrival.getTime())) continue;
    const date = dateInKolkata(expectedArrival);
    const arrivals = stockArrivalsByDate.get(date) || [];
    for (const item of order.items) {
      arrivals.push({
        id: `${order._id}-${item.productId}-${item.sizeGrams}`,
        productName: item.productName,
        sizeGrams: item.sizeGrams,
      });
    }
    stockArrivalsByDate.set(date, arrivals);
  }
  const monthDate = new Date(`${month}-15T12:00:00.000Z`);
  const monthTitle = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: TIME_ZONE }).format(monthDate);
  const selectedSummary = selectedDate ? daysByDate.get(selectedDate) : null;
  const stockArrivalsForDay = selectedDate
    ? pendingStockOrders.filter((order) => dateInKolkata(order.expectedArrivalAt) === selectedDate)
    : [];

  return (
    <section className="surface-panel dashboard-panel dashboard-calendar-panel">
      <div className="dashboard-panel-heading">
        <div><p className="eyebrow">SALES CALENDAR</p><h2>{monthTitle}</h2></div>
        <div className="dashboard-calendar-controls">
          <button type="button" className="icon-button" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={19} /></button>
          <button type="button" className="icon-button" onClick={() => onMonthChange(shiftMonth(month, 1))} aria-label="Next month"><ChevronRight size={19} /></button>
        </div>
      </div>
      <div className="dashboard-calendar-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {cells.map((date, index) => {
          if (!date) return <div className="calendar-day calendar-day-empty" key={`empty-${index}`} />;
          const daily = daysByDate.get(date);
          const stockArrivals = stockArrivalsByDate.get(date) || [];
          return (
            <button type="button" className={`calendar-day ${selectedDate === date ? 'calendar-day-selected' : ''}`} key={date} onClick={() => onSelectDate(date)}>
              <span className="calendar-day-number">{Number(date.slice(-2))}</span>
              <span className="calendar-day-sales">{formatCurrency(daily?.sales || 0)}</span>
              {stockArrivals.length > 0 && (
                <span
                  className="calendar-stock-arrival-tag"
                  title={stockArrivals.map((item) => `${item.productName} ${item.sizeGrams}g`).join(', ')}
                  aria-label={`Expected stock delivery: ${stockArrivals.map((item) => item.productName).join(', ')}`}
                >
                  {stockArrivals[0].productName}{stockArrivals.length > 1 ? ` +${stockArrivals.length - 1}` : ''}
                </span>
              )}
              <span className="calendar-day-products">
                {(daily?.products || []).slice(0, 2).map((product) => `${product.name} ${product.quantity}`).join(', ')}
                {(daily?.products?.length || 0) > 2 ? ` +${daily.products.length - 2} more` : ''}
              </span>
            </button>
          );
        })}
      </div>
      {selectedDate && (
        <section className="dashboard-day-panel">
          <div className="dashboard-panel-heading">
            <div><p className="eyebrow">DAY SUMMARY</p><h3>{dateLabel(selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })}</h3></div>
            <button type="button" className="button button-outline" onClick={() => onSelectDate('')}>Close</button>
          </div>
          <p className="dashboard-day-sales">{formatCurrency(selectedSummary?.sales || 0)} sales · {selectedSummary?.orderCount || 0} orders</p>
          <div className="dashboard-day-products">
            <strong>Products sold</strong>
            {selectedSummary?.products?.length
              ? selectedSummary.products.map((product) => <span key={product.productId}>{product.name} · {product.quantity}</span>)
              : <span>No products sold on this day.</span>}
          </div>
          <h4>Orders</h4>
          {dayOrdersLoading ? <p className="subtle-copy">Loading day orders…</p> : (
            <OrdersTable
              orders={dayOrders}
              page={1}
              pages={1}
              onPageChange={() => {}}
              onOpenOrder={onOpenOrder}
              onMarkDelivered={onMarkDelivered}
              updatingDelivery={updatingDelivery}
            />
          )}
          <h4>Stock arrivals</h4>
          {stockArrivalsForDay.length
            ? <div className="dashboard-stock-arrivals">{stockArrivalsForDay.map((order) => {
              const due = new Date(order.expectedArrivalAt).getTime() <= Date.now();
              return (
                <div className="dashboard-stock-arrival" key={order._id}>
                  <div><strong>{formatDateTime(order.expectedArrivalAt)}</strong><span>{order.items.length} product types · {formatCurrency(order.totalCost)}</span></div>
                  {due && <button type="button" className="button button-primary" onClick={() => onReceiveStockArrival(order)}>Mark as arrived</button>}
                </div>
              );
            })}</div>
            : <p className="subtle-copy">No pending stock arrivals on this day.</p>}
        </section>
      )}
    </section>
  );
}

function Dashboard({ pendingStockOrders, onReceiveStockArrival }) {
  const today = useMemo(() => istDateOnly(), []);
  const currentMonth = useMemo(() => monthOf(today), [today]);
  const [from, setFrom] = useState(monthStart(currentMonth));
  const [to, setTo] = useState(today);
  const [category, setCategory] = useState('all');
  const [chartMetric, setChartMetric] = useState('sales');
  const [historyPage, setHistoryPage] = useState(1);
  const [calendarMonth, setCalendarMonth] = useState(currentMonth);
  const [selectedDate, setSelectedDate] = useState('');
  const [todaySummary, setTodaySummary] = useState(emptySummary());
  const [weekSummary, setWeekSummary] = useState(emptySummary());
  const [monthSummary, setMonthSummary] = useState(emptySummary());
  const [customSummary, setCustomSummary] = useState(emptySummary());
  const [salesDays, setSalesDays] = useState([]);
  const [trending, setTrending] = useState([]);
  const [history, setHistory] = useState({ orders: [], page: 1, pages: 1, total: 0 });
  const [calendar, setCalendar] = useState(null);
  const [reminders, setReminders] = useState({ upcomingStockArrivals: [], overdueStock: [] });
  const [lowStock, setLowStock] = useState({ threshold: null, trendingThreshold: null, items: [] });
  const [dayOrders, setDayOrders] = useState([]);
  const [dayOrdersLoading, setDayOrdersLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailId, setDetailId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [updatingDelivery, setUpdatingDelivery] = useState('');
  const chartCanvas = useRef(null);

  useEffect(() => {
    if (!detailId) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [detailId]);

  const rangeValid = Boolean(from && to && from <= to);
  const weekFrom = startOfWeek(today);
  const monthFrom = monthStart(currentMonth);

  useEffect(() => {
    let active = true;
    if (!rangeValid) {
      setLoading(false);
      setError('Choose a valid date range.');
      return () => { active = false; };
    }
    setLoading(true);
    setError('');
    const range = { from, to };
    Promise.all([
      getDashboardSummary({ from: today, to: today }),
      getDashboardSummary({ from: weekFrom, to: today }),
      getDashboardSummary({ from: monthFrom, to: today }),
      getDashboardSummary(range),
      getSalesByDay(range),
      getTrendingProducts(range, category),
      getOrders({ ...range, page: historyPage }),
      getDashboardReminders(),
      getLowStock(),
    ]).then(([todayResult, weekResult, monthResult, customResult, salesResult, trendingResult, ordersResult, reminderResult, stockResult]) => {
      if (!active) return;
      setTodaySummary(todayResult.summary);
      setWeekSummary(weekResult.summary);
      setMonthSummary(monthResult.summary);
      setCustomSummary(customResult.summary);
      setSalesDays(salesResult.days);
      setTrending(trendingResult.products);
      setHistory(ordersResult);
      setReminders(reminderResult);
      setLowStock(stockResult);
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Could not load dashboard data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [from, to, today, weekFrom, monthFrom, category, historyPage, rangeValid]);

  useEffect(() => {
    let active = true;
    getCalendarMonth(calendarMonth).then((result) => {
      if (active) setCalendar(result);
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Could not load the sales calendar.');
    });
    return () => { active = false; };
  }, [calendarMonth]);

  useEffect(() => {
    let active = true;
    if (!selectedDate) {
      setDayOrders([]);
      return () => { active = false; };
    }
    setDayOrdersLoading(true);
    getOrders({ from: selectedDate, to: selectedDate, limit: 100 }).then((result) => {
      if (active) setDayOrders(result.orders);
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Could not load orders for that day.');
    }).finally(() => {
      if (active) setDayOrdersLoading(false);
    });
    return () => { active = false; };
  }, [selectedDate]);

  const chartRows = useMemo(() => {
    if (!rangeValid) return [];
    const byDate = new Map(salesDays.map((day) => [day.date, day]));
    const days = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const daily = byDate.get(date);
      days.push({ date, value: daily?.[chartMetric] || 0 });
    }
    return days;
  }, [from, to, salesDays, chartMetric, rangeValid]);

  useEffect(() => {
    if (!chartCanvas.current) return undefined;
    const chart = new Chart(chartCanvas.current, {
      type: 'line',
      data: {
        labels: chartRows.map(({ date }) => dateLabel(date)),
        datasets: [{
          label: chartMetric === 'sales' ? 'Sales' : 'Profit',
          data: chartRows.map(({ value }) => value),
          borderColor: chartMetric === 'sales' ? '#3479b4' : '#25845c',
          backgroundColor: chartMetric === 'sales' ? 'rgba(52, 121, 180, .14)' : 'rgba(37, 132, 92, .13)',
          fill: true,
          tension: 0.3,
          pointRadius: chartRows.length > 45 ? 0 : 3,
          pointHoverRadius: 5,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${formatCurrency(context.parsed.y)}` } },
        },
        scales: {
          y: { beginAtZero: true, ticks: { callback: (value) => formatCurrency(value) }, grid: { color: '#edf2f7' } },
          x: { grid: { display: false }, ticks: { maxTicksLimit: 10, maxRotation: 0 } },
        },
      },
    });
    return () => chart.destroy();
  }, [chartRows, chartMetric]);

  function openOrderDetails(orderId) {
    setDetailId(orderId);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    getOrderDetails(orderId).then((result) => setDetail(result.order)).catch((requestError) => {
      setDetailError(requestError.message || 'Could not load order details.');
    }).finally(() => setDetailLoading(false));
  }

  async function markAsDelivered(orderId) {
    setUpdatingDelivery(orderId);
    try {
      const { order } = await markCustomerOrderDelivered(orderId);
      setHistory((current) => ({
        ...current,
        orders: current.orders.map((item) => item._id === orderId ? { ...item, deliveryStatus: order.deliveryStatus } : item),
      }));
      setDayOrders((current) => current.map((item) => item._id === orderId ? { ...item, deliveryStatus: order.deliveryStatus } : item));
      setDetail((current) => current?._id === orderId ? { ...current, deliveryStatus: order.deliveryStatus } : current);
    } catch (requestError) {
      setError(requestError.message || 'Could not update delivery status.');
    } finally {
      setUpdatingDelivery('');
    }
  }

  function changeRange(field, value) {
    setHistoryPage(1);
    if (field === 'from') setFrom(value);
    else setTo(value);
  }

  const summaryCards = [
    { label: 'TODAY', summary: todaySummary },
    { label: 'THIS WEEK', summary: weekSummary },
    { label: 'THIS MONTH', summary: monthSummary },
    { label: 'CUSTOM RANGE', summary: customSummary },
  ];

  return (
    <div className="dashboard-page other-page-scroll">
      <section className="dashboard-range-bar surface-panel">
        <div><p className="eyebrow">CUSTOM RANGE</p><strong>Choose sales dates</strong></div>
        <label className="dashboard-date-input"><span>From</span><input type="date" value={from} max={to || undefined} onChange={(event) => changeRange('from', event.target.value)} /></label>
        <label className="dashboard-date-input"><span>To</span><input type="date" value={to} min={from || undefined} onChange={(event) => changeRange('to', event.target.value)} /></label>
      </section>
      {error && <p className="form-message error-message page-error" role="alert"><AlertCircle size={18} />{error}</p>}
      {loading && <p className="dashboard-loading">Updating dashboard…</p>}
      <section className="dashboard-summary-grid" aria-label="Sales summaries">
        {summaryCards.map((card) => <SummaryCard key={card.label} {...card} />)}
      </section>

      <section className="surface-panel dashboard-panel dashboard-chart-panel">
        <div className="dashboard-panel-heading">
          <div><p className="eyebrow">SALES PERFORMANCE</p><h2>Daily {chartMetric}</h2></div>
          <div className="dashboard-toggle" role="group" aria-label="Chart metric">
            <button type="button" className={chartMetric === 'sales' ? 'selected' : ''} aria-pressed={chartMetric === 'sales'} onClick={() => setChartMetric('sales')}>Sales</button>
            <button type="button" className={chartMetric === 'profit' ? 'selected' : ''} aria-pressed={chartMetric === 'profit'} onClick={() => setChartMetric('profit')}>Profit</button>
          </div>
        </div>
        <div className="dashboard-chart-wrap"><canvas ref={chartCanvas} aria-label={`${chartMetric} by day`} role="img" /></div>
      </section>

      <section className="surface-panel dashboard-panel dashboard-trending-panel">
        <div className="dashboard-panel-heading">
          <div><p className="eyebrow">TOP SELLERS</p><h2>Trending products</h2></div>
          <label className="dashboard-filter"><span>Category</span>
            <select value={category} onChange={(event) => { setHistoryPage(1); setCategory(event.target.value); }}>
              <option value="all">All products</option><option value="pickle">Pickles</option><option value="podi">Podis</option>
            </select>
          </label>
        </div>
        {trending.length ? (
          <ol className="dashboard-trending-list">
            {trending.map((product, index) => (
              <li key={product.productId}>
                <span className="trending-rank">{index + 1}</span>
                <div className="trending-product-name"><strong>{product.name}</strong><span lang="te">{product.teluguName}</span></div>
                <div className="trending-stats">
                  <span className="trending-quantity">{product.quantitySold} sold</span>
                  <strong className="trending-revenue">{formatCurrency(product.revenue)}</strong>
                </div>
              </li>
            ))}
          </ol>
        ) : <div className="dashboard-empty">No products sold in this range.</div>}
      </section>

      <section className="surface-panel dashboard-panel dashboard-history-panel">
        <div className="dashboard-panel-heading"><div><p className="eyebrow">CUSTOMER ORDERS</p><h2>Order history</h2></div><span className="dashboard-result-count">{history.total} orders</span></div>
        <OrdersTable
          orders={history.orders}
          page={history.page}
          pages={history.pages}
          onPageChange={setHistoryPage}
          onOpenOrder={openOrderDetails}
          onMarkDelivered={markAsDelivered}
          updatingDelivery={updatingDelivery}
        />
      </section>

      <CalendarPanel
        month={calendarMonth}
        calendar={calendar}
        selectedDate={selectedDate}
        dayOrders={dayOrders}
        dayOrdersLoading={dayOrdersLoading}
        pendingStockOrders={pendingStockOrders}
        updatingDelivery={updatingDelivery}
        onMonthChange={(nextMonth) => { setSelectedDate(''); setCalendarMonth(nextMonth); }}
        onSelectDate={setSelectedDate}
        onOpenOrder={openOrderDetails}
        onMarkDelivered={markAsDelivered}
        onReceiveStockArrival={onReceiveStockArrival}
      />

      <section className="dashboard-lower-grid">
        <section className="surface-panel dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="eyebrow">NEXT 7 DAYS</p><h2>Reminders</h2></div><CalendarDays size={20} /></div>
          {reminders.overdueStock.length > 0 && (
            <div className="dashboard-reminder-group overdue-reminders">
              <h3>Overdue stock</h3>
              {reminders.overdueStock.map((order) => <p key={order._id}><strong>Overdue</strong> · {formatDateTime(order.expectedArrivalAt)} · {order.items.length} products</p>)}
            </div>
          )}
          <div className="dashboard-reminder-group">
            <h3>Upcoming stock arrivals</h3>
            {reminders.upcomingStockArrivals.length
              ? reminders.upcomingStockArrivals.map((order) => <p key={order._id}>{formatDateTime(order.expectedArrivalAt)} · {order.items.length} products</p>)
              : <p className="subtle-copy">No stock arrivals due in the next 7 days.</p>}
          </div>
        </section>

        <section className="surface-panel dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="eyebrow">INVENTORY ALERTS</p><h2>Low stock</h2></div><Package size={20} /></div>
          <p className="dashboard-threshold">{lowStock.threshold === null ? 'Loading threshold…' : `<${lowStock.threshold} generally · <${lowStock.trendingThreshold} for this week’s top 5`}</p>
          {lowStock.items.length ? (
            <ul className="dashboard-low-stock-list">
              {lowStock.items.map((item) => <li key={`${item.productId}-${item.sizeGrams}`}>
                <div><strong>{item.productName}</strong><span>{item.sizeGrams}g {item.isTrending ? '· Weekly trending' : ''}</span></div><b>{item.quantity} left / {item.alertThreshold}</b>
              </li>)}
            </ul>
          ) : <div className="dashboard-empty dashboard-low-stock-ok"><TrendingUp size={18} />No low-stock items.</div>}
        </section>
      </section>

      {detailId && (
        <OrderDetailsDialog
          order={detail}
          loading={detailLoading}
          error={detailError}
          updatingDelivery={updatingDelivery === detailId}
          onClose={() => { setDetailId(''); setDetail(null); }}
          onMarkDelivered={markAsDelivered}
        />
      )}
    </div>
  );
}

export default Dashboard;
