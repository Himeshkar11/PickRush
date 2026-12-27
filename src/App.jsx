import { useMemo, useRef, useState } from 'react';
import {
  Archive, ArrowDownToLine, BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight,
  CircleAlert, ClipboardList, Home, Menu, Package, Plus, Search, Settings, ShoppingBag,
  TrendingUp, X,
} from 'lucide-react';
import {
  clearBusinessData, createDemoData, exportBusinessData, loadBusinessData,
  parseBusinessData, saveBusinessData,
} from './services/storageService.js';
import {
  formatCurrency, formatDate, formatTime, getWeekStart, localDateKey, LOW_STOCK_LIMIT,
  newId, transactionDateKey, transactionTotals,
} from './utils.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'sell', label: 'Sell products', icon: ShoppingBag },
  { id: 'history', label: 'History', icon: ClipboardList },
  { id: 'inventory', label: 'Products / Inventory', icon: Package },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES = {
  home: ['Good to see you', 'Here is how your business is doing today.'],
  sell: ['Sell products', 'Record a sale and keep your stock up to date.'],
  history: ['Sales history', 'Review sales, profit and daily activity.'],
  inventory: ['Products & inventory', 'Keep product details and stock in one place.'],
  settings: ['Settings', 'Manage your data and business records.'],
};

function SummaryCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  return (
    <article className="summary-card">
      <div className={`summary-icon ${tone}`} aria-hidden="true"><Icon size={22} strokeWidth={2} /></div>
      <div className="summary-copy">
        <p className="summary-label">{label}</p>
        <p className="summary-value">{value}</p>
        <p className="summary-note">{note}</p>
      </div>
    </article>
  );
}

function EmptyState({ title, message }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true"><Archive size={23} /></div>
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

function ProductTile({ product, onSelect, selectable = false, onEdit, onDelete }) {
  const low = product.stock <= LOW_STOCK_LIMIT;
  return (
    <article className={`product-tile ${selectable ? 'product-tile-selectable' : ''}`}>
      <div className="product-tile-top">
        <div className="product-symbol product-thumbnail" aria-hidden="true">
          <Package size={21} />
          {product.imageUrl && <img src={product.imageUrl} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
        </div>
        <span className={`stock-badge ${product.stock === 0 ? 'out' : low ? 'low' : 'in'}`}>
          {product.stock === 0 ? 'Out of stock' : low ? 'Low stock' : 'In stock'}
        </span>
      </div>
      <h3>{product.name}</h3>
      <p className="product-category">{product.category || 'Other'}</p>
      <div className="product-price-row">
        <span>Selling price</span><strong>{formatCurrency(product.sellingPrice)}</strong>
      </div>
      <div className="product-facts">
        <span>Cost {formatCurrency(product.costPrice)}</span>
        <span>{product.stock} {product.unit || 'item'}{product.stock === 1 ? '' : 's'} available</span>
      </div>
      {selectable ? (
        <button className="button button-outline product-action" type="button" onClick={() => onSelect(product)} disabled={product.stock < 1}>
          {product.stock < 1 ? 'Out of stock' : 'Select product'}
        </button>
      ) : (
        <div className="product-tile-actions">
          <button type="button" className="button button-quiet" onClick={() => onEdit(product)}>Edit product</button>
          <button type="button" className="button button-quiet danger-text" onClick={() => onDelete(product)} aria-label={`Delete ${product.name}`}>Delete</button>
        </div>
      )}
    </article>
  );
}

function ProductFields({ initial, onSave, onCancel }) {
  const [values, setValues] = useState(initial || {
    name: '', category: 'Pickles', costPrice: '', sellingPrice: '', stock: '', unit: 'jar', description: '', imageUrl: '',
  });
  const [error, setError] = useState('');
  const update = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const product = {
      ...values,
      name: values.name.trim(),
      category: values.category.trim() || 'Other',
      unit: values.unit.trim() || 'item',
      costPrice: Number(values.costPrice),
      sellingPrice: Number(values.sellingPrice),
      stock: Number(values.stock),
      description: values.description.trim(),
      imageUrl: values.imageUrl.trim(),
    };
    if (!product.name) return setError('Enter a product name.');
    if (![product.costPrice, product.sellingPrice, product.stock].every(Number.isFinite)
      || product.costPrice < 0 || product.sellingPrice < 0 || product.stock < 0) {
      return setError('Enter valid prices and a stock amount of zero or more.');
    }
    setError('');
    onSave(product);
  };

  return (
    <form className="form-panel" onSubmit={submit} noValidate>
      <div className="form-heading">
        <div>
          <p className="eyebrow">{initial?.id ? 'UPDATE PRODUCT' : 'NEW PRODUCT'}</p>
          <h2>{initial?.id ? 'Edit product details' : 'Add a product'}</h2>
        </div>
        <button type="button" className="icon-button" onClick={onCancel} aria-label="Close product form"><X size={21} /></button>
      </div>
      <div className="form-grid">
        <label className="field"><span>Product name</span><input name="name" value={values.name} onChange={update} required autoFocus placeholder="For example, Mango Pickle" /></label>
        <label className="field"><span>Category</span><input name="category" value={values.category} onChange={update} placeholder="For example, Pickles" /></label>
        <label className="field"><span>Cost price (₹)</span><input name="costPrice" type="number" min="0" step="0.01" value={values.costPrice} onChange={update} required /></label>
        <label className="field"><span>Selling price (₹)</span><input name="sellingPrice" type="number" min="0" step="0.01" value={values.sellingPrice} onChange={update} required /></label>
        <label className="field"><span>Available stock</span><input name="stock" type="number" min="0" step="1" value={values.stock} onChange={update} required /></label>
        <label className="field"><span>Unit</span><input name="unit" value={values.unit} onChange={update} placeholder="jar, packet, kg" /></label>
        <label className="field field-wide"><span>Description <small>(optional)</small></span><textarea name="description" value={values.description} onChange={update} rows="2" placeholder="A short note about this product" /></label>
        <label className="field field-wide"><span>Image URL <small>(optional)</small></span><input name="imageUrl" type="url" value={values.imageUrl || ''} onChange={update} placeholder="https://example.com/product-image.jpg" /></label>
      </div>
      {error && <p className="form-error" role="alert"><CircleAlert size={18} />{error}</p>}
      <div className="form-actions">
        <button type="button" className="button button-outline" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary">{initial?.id ? 'Save changes' : 'Add product'}</button>
      </div>
    </form>
  );
}

function SalePanel({ product, onComplete, onCancel }) {
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState('');
  const count = Number(quantity);
  const valid = Number.isInteger(count) && count > 0 && count <= product.stock;
  const revenue = valid ? count * product.sellingPrice : 0;
  const cost = valid ? count * product.costPrice : 0;

  function submit(event) {
    event.preventDefault();
    if (!valid) {
      setError(count > product.stock ? `Only ${product.stock} ${product.unit || 'item'}${product.stock === 1 ? '' : 's'} available.` : 'Enter a whole number greater than zero.');
      return;
    }
    onComplete(product, count);
  }

  return (
    <form className="sale-panel" onSubmit={submit} noValidate>
      <div className="sale-panel-heading">
        <div className="product-symbol" aria-hidden="true"><ShoppingBag size={21} /></div>
        <button type="button" className="icon-button" onClick={onCancel} aria-label="Cancel sale"><X size={21} /></button>
      </div>
      <p className="eyebrow">SALE DETAILS</p>
      <h2>{product.name}</h2>
      <p className="sale-unit-price">{formatCurrency(product.sellingPrice)} <span>per {product.unit || 'item'}</span></p>
      <div className="sale-stock-line"><span>Available stock</span><strong>{product.stock} {product.unit || 'item'}{product.stock === 1 ? '' : 's'}</strong></div>
      <label className="field quantity-field">
        <span>Quantity to sell</span>
        <div className="quantity-controls">
          <button type="button" className="quantity-button" onClick={() => setQuantity(String(Math.max(1, count - 1)))} aria-label="Decrease quantity">−</button>
          <input type="number" min="1" max={product.stock} step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} aria-label="Quantity to sell" />
          <button type="button" className="quantity-button" onClick={() => setQuantity(String(Math.min(product.stock, (Number.isFinite(count) ? count : 0) + 1)))} aria-label="Increase quantity">+</button>
        </div>
      </label>
      <div className="sale-calculations">
        <div><span>Total sale</span><strong>{formatCurrency(revenue)}</strong></div>
        <div><span>Total cost</span><strong>{formatCurrency(cost)}</strong></div>
        <div className="profit-line"><span>Profit</span><strong>{formatCurrency(revenue - cost)}</strong></div>
        {valid && <div><span>Stock after sale</span><strong>{product.stock - count} {product.unit || 'item'}{product.stock - count === 1 ? '' : 's'}</strong></div>}
      </div>
      {error && <p className="form-error" role="alert"><CircleAlert size={18} />{error}</p>}
      <button type="submit" className="button button-primary button-large sale-submit" disabled={product.stock < 1}><Check size={19} />Complete sale</button>
      <button type="button" className="button button-quiet sale-cancel" onClick={onCancel}>Cancel</button>
    </form>
  );
}

function TransactionDetails({ transaction, onClose }) {
  if (!transaction) return null;
  const totals = transactionTotals(transaction);
  return (
    <section className="details-panel" aria-live="polite">
      <div className="details-heading">
        <div><p className="eyebrow">TRANSACTION DETAILS</p><h2>{transaction.id}</h2></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Close transaction details"><X size={21} /></button>
      </div>
      <div className="details-grid">
        <div><span>Date &amp; time</span><strong>{formatDate(transaction.createdAt)} · {formatTime(transaction.createdAt)}</strong></div>
        <div><span>Product</span><strong>{transaction.productName}</strong></div>
        <div><span>Quantity</span><strong>{transaction.quantity} {transaction.unit || 'item'}{transaction.quantity === 1 ? '' : 's'}</strong></div>
        <div><span>Cost per unit</span><strong>{formatCurrency(transaction.costPerUnit)}</strong></div>
        <div><span>Selling price per unit</span><strong>{formatCurrency(transaction.sellingPricePerUnit)}</strong></div>
        <div><span>Total cost</span><strong>{formatCurrency(totals.cost)}</strong></div>
        <div><span>Total revenue</span><strong>{formatCurrency(totals.revenue)}</strong></div>
        <div><span>Profit</span><strong className={totals.profit >= 0 ? 'profit-text' : 'loss-text'}>{formatCurrency(totals.profit)}</strong></div>
      </div>
    </section>
  );
}

function TransactionList({ transactions, onSelect, selectedId }) {
  if (!transactions.length) {
    return <EmptyState title="No sales to show" message="Completed sales will appear here." />;
  }
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Transaction</th><th>Date &amp; time</th><th>Product</th><th>Qty</th><th>Total revenue</th><th>Profit</th></tr></thead>
        <tbody>
          {transactions.map((transaction) => {
            const totals = transactionTotals(transaction);
            return (
              <tr key={transaction.id} className={selectedId === transaction.id ? 'selected-row' : ''}>
                <td><button className="table-link" type="button" onClick={() => onSelect(transaction)} aria-label={`View transaction ${transaction.id}`}>{transaction.id}</button></td>
                <td><span>{formatDate(transaction.createdAt)}</span><small>{formatTime(transaction.createdAt)}</small></td>
                <td>{transaction.productName}</td>
                <td>{transaction.quantity} {transaction.unit || ''}</td>
                <td>{formatCurrency(totals.revenue)}</td>
                <td className={totals.profit >= 0 ? 'profit-text' : 'loss-text'}>{formatCurrency(totals.profit)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="transaction-cards">
        {transactions.map((transaction) => {
          const totals = transactionTotals(transaction);
          return (
            <button type="button" key={transaction.id} className={`transaction-card ${selectedId === transaction.id ? 'selected' : ''}`} onClick={() => onSelect(transaction)}>
              <span className="transaction-card-top"><strong>{transaction.productName}</strong><span>{formatCurrency(totals.revenue)}</span></span>
              <span>{formatDate(transaction.createdAt)} · {formatTime(transaction.createdAt)} · Qty {transaction.quantity}</span>
              <span className="profit-text">Profit {formatCurrency(totals.profit)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProfitCalendar({ transactions, onSelectDay, selectedDay, month, onChangeMonth }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const monthlyProfit = transactions.reduce((sum, transaction) => {
    return transactionDateKey(transaction).startsWith(`${year}-${String(monthIndex + 1).padStart(2, '0')}`)
      ? sum + transactionTotals(transaction).profit : sum;
  }, 0);
  const profitByDay = {};
  transactions.forEach((transaction) => {
    const key = transactionDateKey(transaction);
    if (key.startsWith(`${year}-${String(monthIndex + 1).padStart(2, '0')}`)) {
      profitByDay[key] = (profitByDay[key] || 0) + transactionTotals(transaction).profit;
    }
  });
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <section className="panel calendar-panel">
      <div className="section-heading calendar-heading">
        <div><p className="eyebrow">DAILY PROFIT</p><h2>Profit calendar</h2></div>
        <div className="calendar-month">
          <button className="icon-button" type="button" onClick={() => onChangeMonth(-1)} aria-label="Previous month"><ChevronLeft size={21} /></button>
          <strong>{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(month)}</strong>
          <button className="icon-button" type="button" onClick={() => onChangeMonth(1)} aria-label="Next month"><ChevronRight size={21} /></button>
        </div>
      </div>
      <div className="calendar-grid" role="grid" aria-label={`${new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(month)} profit calendar`}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div className="calendar-weekday" role="columnheader" key={day}>{day}</div>)}
        {cells.map((day, index) => {
          if (!day) return <div key={`empty-${index}`} className="calendar-day empty-day" aria-hidden="true" />;
          const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const profit = profitByDay[key] || 0;
          const hasSales = Object.prototype.hasOwnProperty.call(profitByDay, key);
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              aria-pressed={selectedDay === key}
              aria-label={`${formatDate(`${key}T12:00:00`, { day: 'numeric', month: 'long', year: 'numeric' })}, profit ${formatCurrency(profit)}${hasSales ? '' : ', no sales'}`}
              className={`calendar-day ${hasSales ? 'has-profit' : ''} ${selectedDay === key ? 'selected-day' : ''}`}
              onClick={() => onSelectDay(key)}
            >
              <span className="day-number">{day}</span>
              <span className={profit < 0 ? 'loss-text' : hasSales ? 'profit-text' : 'day-zero'}>{hasSales ? formatCurrency(profit) : '—'}</span>
            </button>
          );
        })}
      </div>
      <div className="calendar-legend"><span><i className="legend-dot" />Sales recorded</span><span>— No sales</span></div>
      <div className="month-summary"><span>Profit this month</span><strong className={monthlyProfit < 0 ? 'loss-text' : 'profit-text'}>{formatCurrency(monthlyProfit)}</strong></div>
    </section>
  );
}

function App() {
  const [initial] = useState(() => loadBusinessData());
  const [data, setData] = useState(initial.data);
  const [storageWarning, setStorageWarning] = useState(initial.warning);
  const [page, setPage] = useState('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All categories');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [dateFilter, setDateFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [historyProduct, setHistoryProduct] = useState('All products');
  const [selectedDay, setSelectedDay] = useState(localDateKey());
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [trendingDays, setTrendingDays] = useState(data.preferences.trendingDays || 30);
  const importRef = useRef(null);
  const [importMessage, setImportMessage] = useState('');

  function commit(nextData) {
    saveBusinessData(nextData);
    setData(nextData);
  }

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  }

  function navigate(nextPage) {
    setPage(nextPage);
    setSearch('');
    setCategory('All categories');
    setMobileNavOpen(false);
    setSelectedProduct(null);
    setShowProductForm(false);
    setEditingProduct(null);
  }

  const categories = useMemo(() => [...new Set(data.products.map((product) => product.category || 'Other'))].sort(), [data.products]);
  const filteredProducts = useMemo(() => data.products.filter((product) => {
    const matchesText = product.name.toLowerCase().includes(search.toLowerCase())
      || (product.category || '').toLowerCase().includes(search.toLowerCase());
    return matchesText && (category === 'All categories' || product.category === category);
  }), [data.products, search, category]);

  const todayKey = localDateKey();
  const todayTransactions = data.transactions.filter((transaction) => transactionDateKey(transaction) === todayKey);
  const todayTotals = todayTransactions.reduce((sum, transaction) => {
    const totals = transactionTotals(transaction);
    return { revenue: sum.revenue + totals.revenue, profit: sum.profit + totals.profit };
  }, { revenue: 0, profit: 0 });

  const profitDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = localDateKey(date);
    const profit = data.transactions
      .filter((transaction) => transactionDateKey(transaction) === key)
      .reduce((sum, transaction) => sum + transactionTotals(transaction).profit, 0);
    return { date, key, profit };
  });
  const maxProfit = Math.max(1, ...profitDays.map((day) => Math.max(0, day.profit)));

  const trendingCutoff = new Date();
  trendingCutoff.setDate(trendingCutoff.getDate() - (trendingDays - 1));
  const trending = data.transactions
    .filter((transaction) => new Date(transaction.createdAt) >= new Date(trendingCutoff.getFullYear(), trendingCutoff.getMonth(), trendingCutoff.getDate()))
    .reduce((result, transaction) => {
      const current = result[transaction.productId] || { name: transaction.productName, quantity: 0, revenue: 0 };
      current.quantity += transaction.quantity;
      current.revenue += transactionTotals(transaction).revenue;
      result[transaction.productId] = current;
      return result;
    }, {});
  const trendingProduct = Object.values(trending).sort((a, b) => b.quantity - a.quantity)[0];

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const today = localDateKey(now);
    const weekStart = localDateKey(getWeekStart(now));
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return [...data.transactions].filter((transaction) => {
      const key = transactionDateKey(transaction);
      let matchesDate = true;
      if (dateFilter === 'today') matchesDate = key === today;
      if (dateFilter === 'week') matchesDate = key >= weekStart && key <= today;
      if (dateFilter === 'month') matchesDate = key >= monthStart && key <= today;
      if (dateFilter === 'custom') matchesDate = (!startDate || key >= startDate) && (!endDate || key <= endDate);
      return matchesDate && (historyProduct === 'All products' || transaction.productId === historyProduct);
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [data.transactions, dateFilter, startDate, endDate, historyProduct]);

  const selectedDayTransactions = data.transactions.filter((transaction) => transactionDateKey(transaction) === selectedDay);
  const selectedDayTotals = selectedDayTransactions.reduce((sum, transaction) => {
    const totals = transactionTotals(transaction);
    return { revenue: sum.revenue + totals.revenue, profit: sum.profit + totals.profit };
  }, { revenue: 0, profit: 0 });

  function completeSale(product, quantity) {
    const currentProduct = data.products.find((item) => item.id === product.id);
    if (!currentProduct || quantity > currentProduct.stock) {
      notify('There is not enough stock to complete this sale.');
      setSelectedProduct(null);
      return;
    }
    const transaction = {
      id: newId('SALE'),
      productId: product.id,
      productName: product.name,
      quantity,
      unit: product.unit || 'item',
      costPerUnit: product.costPrice,
      sellingPricePerUnit: product.sellingPrice,
      createdAt: new Date().toISOString(),
    };
    const nextData = {
      ...data,
      products: data.products.map((item) => item.id === product.id ? { ...item, stock: item.stock - quantity } : item),
      transactions: [transaction, ...data.transactions],
    };
    commit(nextData);
    setSelectedProduct(null);
    notify(`Sale recorded. ${product.name} stock has been updated.`);
  }

  function saveProduct(product) {
    const isEditing = Boolean(product.id);
    const savedProduct = { ...product, id: product.id || newId('product') };
    const nextData = {
      ...data,
      products: isEditing
        ? data.products.map((item) => item.id === product.id ? savedProduct : item)
        : [...data.products, savedProduct],
    };
    commit(nextData);
    setShowProductForm(false);
    setEditingProduct(null);
    notify(isEditing ? 'Product details updated.' : 'Product added to your inventory.');
  }

  function deleteProduct(product) {
    if (!window.confirm(`Delete ${product.name}? Past sales will stay in your history.`)) return;
    commit({ ...data, products: data.products.filter((item) => item.id !== product.id) });
    notify(`${product.name} removed from inventory.`);
  }

  function changeTrendingDays(value) {
    const days = Number(value);
    setTrendingDays(days);
    commit({ ...data, preferences: { ...data.preferences, trendingDays: days } });
  }

  function exportData() {
    const blob = new Blob([exportBusinessData(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daybook-backup-${localDateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('Business data exported as a JSON backup.');
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseBusinessData(String(reader.result));
        if (!window.confirm('Import this backup? It will replace the products and sales saved in this browser.')) return;
        commit(imported);
        setTrendingDays(imported.preferences.trendingDays);
        setStorageWarning('');
        setImportMessage('Backup imported successfully.');
        notify('Business backup imported.');
      } catch (error) {
        setImportMessage(error instanceof SyntaxError ? 'This file could not be read as JSON.' : error.message);
      } finally {
        event.target.value = '';
      }
    };
    reader.onerror = () => setImportMessage('The file could not be opened. Please try again.');
    reader.readAsText(file);
  }

  function resetDemo() {
    if (!window.confirm('Reset to the original sample products? This will remove all saved sales and product changes.')) return;
    const demo = createDemoData();
    commit(demo);
    setTrendingDays(30);
    setStorageWarning('');
    setImportMessage('');
    notify('Sample data restored.');
  }

  function clearAllData() {
    if (!window.confirm('Clear all products and sales saved in this browser? This cannot be undone. Export a backup first if you need these records.')) return;
    clearBusinessData();
    const empty = { products: [], transactions: [], preferences: { trendingDays: 30 } };
    commit(empty);
    setTrendingDays(30);
    setStorageWarning('');
    setImportMessage('');
    notify('All business data has been cleared.');
  }

  const [title, subtitle] = PAGE_TITLES[page];

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-backdrop" type="button" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate('home'); }}>
          <span className="brand-mark" aria-hidden="true"><BarChart3 size={22} /></span>
          <span><strong>Daybook</strong><small>Small business register</small></span>
        </a>
        <p className="nav-caption">MENU</p>
        <nav>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button className={`nav-link ${page === id ? 'active' : ''}`} type="button" key={id} onClick={() => navigate(id)} aria-current={page === id ? 'page' : undefined}>
              <Icon size={20} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom"><span className="status-dot" />Your data is saved on this device</div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button type="button" className="mobile-menu-button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation menu"><Menu size={23} /></button>
          <div className="topbar-spacer" />
          <span className="today-date"><CalendarDays size={17} aria-hidden="true" />{formatDate(new Date())}</span>
          <button className="button button-primary topbar-sale" type="button" onClick={() => navigate('sell')}><Plus size={19} />New sale</button>
        </header>

        <main className="page-content">
          <div className="page-heading">
            <div><h1>{title}</h1><p>{subtitle}</p></div>
            {page === 'inventory' && !showProductForm && <button type="button" className="button button-primary" onClick={() => { setEditingProduct(null); setShowProductForm(true); }}><Plus size={19} />Add product</button>}
          </div>

          {storageWarning && <div className="notice warning-notice" role="alert"><CircleAlert size={20} /><span>{storageWarning}</span></div>}

          {page === 'home' && (
            <>
              <section className="summary-grid" aria-label="Today's business summary">
                <SummaryCard label="Today's profit" value={formatCurrency(todayTotals.profit)} note="From completed sales today" icon={TrendingUp} tone="green" />
                <SummaryCard label="Today's sales revenue" value={formatCurrency(todayTotals.revenue)} note="Total value of sales today" icon={BarChart3} tone="blue" />
                <SummaryCard label="Orders today" value={todayTransactions.length} note="Completed transactions" icon={ShoppingBag} tone="purple" />
                <SummaryCard label="Products in stock" value={data.products.reduce((sum, product) => sum + product.stock, 0)} note={`${data.products.length} products listed`} icon={Package} tone="orange" />
              </section>
              <div className="dashboard-grid">
                <section className="panel profit-panel">
                  <div className="section-heading"><div><p className="eyebrow">LAST 7 DAYS</p><h2>Profit overview</h2></div><span className="subtle-label">Daily profit</span></div>
                  {data.transactions.length ? (
                    <div className="profit-chart" role="img" aria-label={`Daily profit for the last seven days: ${profitDays.map((item) => `${formatDate(item.date, { weekday: 'short' })} ${formatCurrency(item.profit)}`).join(', ')}`}>
                      {profitDays.map((day) => (
                        <div className="chart-column" key={day.key}>
                          <span className="chart-value">{day.profit ? formatCurrency(day.profit) : '—'}</span>
                          <div className="chart-bar-track"><div className={`chart-bar ${day.profit < 0 ? 'negative' : ''}`} style={{ height: `${day.profit > 0 ? Math.max(8, (day.profit / maxProfit) * 100) : 0}%` }} /></div>
                          <span className="chart-day">{formatDate(day.date, { weekday: 'short', day: 'numeric' })}</span>
                        </div>
                      ))}
                    </div>
                  ) : <EmptyState title="Your profit overview will appear here" message="Once you record a sale, daily profit will be shown here." />}
                </section>
                <section className="panel trending-panel">
                  <div className="section-heading"><div><p className="eyebrow">BEST SELLER</p><h2>Trending product</h2></div></div>
                  <label className="compact-select"><span>Time period</span><select value={trendingDays} onChange={(event) => changeTrendingDays(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
                  {trendingProduct ? (
                    <div className="trending-result"><div className="trending-icon"><TrendingUp size={23} /></div><div><h3>{trendingProduct.name}</h3><p>{trendingProduct.quantity} sold · {formatCurrency(trendingProduct.revenue)} revenue</p></div></div>
                  ) : <EmptyState title="No sales in this period" message="Your best-selling product will appear here after a sale." />}
                </section>
              </div>
              <section className="panel recent-panel">
                <div className="section-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent sales</h2></div><button type="button" className="text-button" onClick={() => navigate('history')}>View all sales <ChevronRight size={18} /></button></div>
                {data.transactions.length ? (
                  <div className="recent-list">
                    {[...data.transactions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5).map((transaction) => {
                      const totals = transactionTotals(transaction);
                      return <div className="recent-row" key={transaction.id}><div className="recent-product-icon"><ShoppingBag size={18} /></div><div className="recent-info"><strong>{transaction.productName}</strong><span>{transaction.quantity} {transaction.unit || 'item'}{transaction.quantity === 1 ? '' : 's'} · {formatDate(transaction.createdAt)} at {formatTime(transaction.createdAt)}</span></div><div className="recent-amount"><strong>{formatCurrency(totals.revenue)}</strong><span className="profit-text">Profit {formatCurrency(totals.profit)}</span></div></div>;
                    })}
                  </div>
                ) : <EmptyState title="No sales recorded yet" message="When you complete a sale, it will show up here." />}
              </section>
            </>
          )}

          {page === 'sell' && (
            <>
              <div className="toolbar">
                <label className="search-field"><Search size={20} aria-hidden="true" /><span className="sr-only">Search products</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products by name" /></label>
                <label className="filter-field"><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <div className={`sell-layout ${selectedProduct ? 'has-selection' : ''}`}>
                <section>
                  <div className="result-count">{filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'} available</div>
                  {filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product) => <ProductTile key={product.id} product={product} selectable onSelect={setSelectedProduct} />)}</div> : <EmptyState title="No products found" message="Try another search or choose a different category." />}
                </section>
                {selectedProduct && <SalePanel key={selectedProduct.id} product={data.products.find((item) => item.id === selectedProduct.id) || selectedProduct} onComplete={completeSale} onCancel={() => setSelectedProduct(null)} />}
              </div>
            </>
          )}

          {page === 'inventory' && (
            <>
              {showProductForm && <ProductFields key={editingProduct?.id || 'new-product'} initial={editingProduct} onSave={saveProduct} onCancel={() => { setShowProductForm(false); setEditingProduct(null); }} />}
              <div className="toolbar">
                <label className="search-field"><Search size={20} aria-hidden="true" /><span className="sr-only">Search inventory</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products by name" /></label>
                <label className="filter-field"><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
                <span className="inventory-count">{filteredProducts.length} products</span>
              </div>
              {data.products.some((product) => product.stock <= LOW_STOCK_LIMIT) && <div className="notice low-stock-notice"><CircleAlert size={20} /><span>{data.products.filter((product) => product.stock <= LOW_STOCK_LIMIT).length} product(s) have 5 or fewer items in stock.</span></div>}
              {filteredProducts.length ? <div className="product-grid inventory-grid">{filteredProducts.map((product) => <ProductTile key={product.id} product={product} onEdit={(item) => { setEditingProduct(item); setShowProductForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }} onDelete={deleteProduct} />)}</div> : <EmptyState title={data.products.length ? 'No matching products' : 'Your inventory is empty'} message={data.products.length ? 'Try another search or category.' : 'Add your first product to start managing stock.'} />}
            </>
          )}

          {page === 'history' && (
            <>
              <section className="panel history-panel">
                <div className="section-heading"><div><p className="eyebrow">COMPLETED SALES</p><h2>All transactions</h2></div><span className="subtle-label">{filteredTransactions.length} shown</span></div>
                <div className="history-filters">
                  <label className="filter-field"><span>Date range</span><select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}><option value="all">All time</option><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="custom">Choose dates</option></select></label>
                  {dateFilter === 'custom' && <><label className="filter-field"><span>From</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="filter-field"><span>To</span><input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label></>}
                  <label className="filter-field"><span>Product</span><select value={historyProduct} onChange={(event) => setHistoryProduct(event.target.value)}><option>All products</option>{data.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
                </div>
                <TransactionList transactions={filteredTransactions} onSelect={setSelectedTransaction} selectedId={selectedTransaction?.id} />
                <TransactionDetails transaction={selectedTransaction} onClose={() => setSelectedTransaction(null)} />
              </section>
              <ProfitCalendar
                transactions={data.transactions}
                selectedDay={selectedDay}
                month={calendarMonth}
                onSelectDay={(key) => { setSelectedDay(key); setSelectedTransaction(null); }}
                onChangeMonth={(delta) => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))}
              />
              <section className="panel day-transactions">
                <div className="section-heading"><div><p className="eyebrow">SELECTED DAY</p><h2>{formatDate(`${selectedDay}T12:00:00`, { day: 'numeric', month: 'long', year: 'numeric' })}</h2></div></div>
                <div className="day-summary">
                  <div><span>Revenue</span><strong>{formatCurrency(selectedDayTotals.revenue)}</strong></div>
                  <div><span>Orders</span><strong>{selectedDayTransactions.length}</strong></div>
                  <div><span>Profit</span><strong className={selectedDayTotals.profit < 0 ? 'loss-text' : 'profit-text'}>{formatCurrency(selectedDayTotals.profit)}</strong></div>
                </div>
                <TransactionList transactions={selectedDayTransactions} onSelect={setSelectedTransaction} selectedId={selectedTransaction?.id} />
              </section>
            </>
          )}

          {page === 'settings' && (
            <div className="settings-layout">
              <section className="panel settings-panel">
                <div className="settings-icon"><ArrowDownToLine size={22} /></div>
                <div className="settings-copy"><h2>Export your business data</h2><p>Download a JSON backup of your products, stock and sales. Keep this file somewhere safe.</p></div>
                <button type="button" className="button button-outline" onClick={exportData}>Export backup</button>
              </section>
              <section className="panel settings-panel">
                <div className="settings-icon"><Archive size={22} /></div>
                <div className="settings-copy"><h2>Import a backup</h2><p>Restore products and transactions from a Daybook JSON backup. This replaces current saved data.</p>
                  <input ref={importRef} className="sr-only" type="file" accept=".json,application/json" onChange={importData} aria-label="Choose a Daybook JSON backup" />
                  <button type="button" className="button button-outline" onClick={() => importRef.current?.click()}>Choose backup file</button>
                  {importMessage && <p className={importMessage.includes('successfully') ? 'inline-success' : 'form-error'} role="status">{importMessage}</p>}
                </div>
              </section>
              <section className="panel settings-panel">
                <div className="settings-icon"><Package size={22} /></div>
                <div className="settings-copy"><h2>Reset sample data</h2><p>Restore the original sample products and remove your current sales and product changes.</p></div>
                <button type="button" className="button button-outline" onClick={resetDemo}>Reset sample data</button>
              </section>
              <section className="panel settings-panel danger-panel">
                <div className="settings-icon danger-icon"><X size={22} /></div>
                <div className="settings-copy"><h2>Clear all business data</h2><p>Remove all products and sales stored in this browser. This cannot be undone.</p></div>
                <button type="button" className="button button-danger" onClick={clearAllData}>Clear all data</button>
              </section>
              <section className="panel about-panel"><p className="eyebrow">ABOUT YOUR DATA</p><h2>Private and stored on this device</h2><p>Daybook saves records in this browser's local storage. No account or internet connection is needed. Export a backup regularly if you want to keep a copy.</p></section>
            </div>
          )}
        </main>
      </div>
      {toast && <div className="toast" role="status" aria-live="polite"><Check size={19} />{toast}</div>}
    </div>
  );
}

export default App;
