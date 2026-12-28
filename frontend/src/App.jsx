import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Boxes, Check, ChevronRight, ClipboardCheck, Menu, Package,
  ShoppingCart, Truck, X,
} from 'lucide-react';
import {
  confirmStockArrival, createCustomerOrder, createStockOrder, getProducts, getStockOrders,
} from './services/orderingService.js';
import { apiUrl } from './services/apiUrl.js';
import { normalizePhone, validateCustomerDetails } from './customerValidation.js';
import Dashboard from './components/Dashboard.jsx';

const INITIAL_CUSTOMER_DETAILS = { name: '', phone: '', address: '' };
const CUSTOMER_FIELDS = ['name', 'phone', 'address'];

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function formatExpectedArrival(value) {
  if (!value) return 'Choose arrival date and time';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Choose arrival date and time';
  const formattedDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
  const formattedTime = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
  return `${formattedDate} · ${formattedTime}`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function getDefaultSize(product) {
  return product.variants[0]?.sizeGrams || 0;
}

function getSelection(selections, product) {
  return selections[product.id] || { sizeGrams: getDefaultSize(product), quantity: 0 };
}

function getVariant(product, sizeGrams) {
  return product?.variants.find((variant) => variant.sizeGrams === Number(sizeGrams));
}

function ProductCard({
  product,
  selection,
  priceField,
  showStock,
  showExpectedArrival,
  expectedStockArrivalsByProduct,
  onSizeChange,
  onQuantityChange,
}) {
  const variant = getVariant(product, selection.sizeGrams);
  const quantity = Number(selection.quantity) || 0;
  const unitPrice = variant?.[priceField] || 0;
  const total = unitPrice * quantity;
  const expectedArrivals = showExpectedArrival
    ? expectedStockArrivalsByProduct.get(product.id)
    : null;

  function setQuantity(nextQuantity) {
    onQuantityChange(product, Math.min(999, Math.max(0, nextQuantity)));
  }

  return (
    <article className="product-card">
      <div className="product-sizes" aria-label={`${product.englishName} pack size`}>
        {product.variants.length > 1 ? product.variants.map((item) => (
          <button
            type="button"
            className={`size-button ${selection.sizeGrams === item.sizeGrams ? 'selected' : ''}`}
            aria-pressed={selection.sizeGrams === item.sizeGrams}
            key={item.sizeGrams}
            onClick={() => onSizeChange(product, item.sizeGrams)}
          >
            {item.sizeGrams}g
          </button>
        )) : (
          <span className="single-size-label">{selection.sizeGrams}g</span>
        )}
      </div>
      <div className="product-card-body">
        <div className="product-image-wrap">
          <img
            src={apiUrl(product.imagePath)}
            alt={product.englishName}
            loading="lazy"
            onError={(event) => event.currentTarget.classList.add('product-image-failed')}
          />
          <span className="product-image-fallback" aria-hidden="true">{product.category === 'pickle' ? '🫙' : '🌶️'}</span>
        </div>
        <div className="product-card-content">
          <div className="product-card-names">
            <strong>{product.englishName}</strong>
            <span lang="te" className="product-telugu">{product.teluguName}</span>
            {expectedArrivals?.size > 0 && (
              <div className="stock-arrival-tags" aria-label={`Expected stock arrivals for ${product.englishName}`}>
                {[...expectedArrivals.entries()]
                  .sort(([firstSize], [secondSize]) => firstSize - secondSize)
                  .map(([sizeGrams, expectedArrival]) => (
                    <span className="stock-arrival-tag" key={`${sizeGrams}-${expectedArrival.toISOString()}`}>
                      {sizeGrams}g · Expected {formatDate(expectedArrival)}
                    </span>
                  ))}
              </div>
            )}
          </div>
          {showStock && (
            <p className={`stock-caption ${(variant?.availableQuantity || 0) < 1 ? 'stock-empty' : ''}`}>
              {variant?.availableQuantity || 0} in stock
            </p>
          )}
          <div className="product-order-row">
            <div className="quantity-stepper" aria-label={`Quantity for ${product.englishName}`}>
              <button
                type="button"
                aria-label={`Decrease ${product.englishName} quantity`}
                disabled={quantity <= 0}
                onClick={() => setQuantity(quantity - 1)}
              >
                −
              </button>
              <input
                aria-label={`${product.englishName} quantity`}
                type="number"
                min="0"
                max="999"
                step="1"
                value={selection.quantity}
                onChange={(event) => {
                  if (event.target.value === '') {
                    onQuantityChange(product, '');
                    return;
                  }
                  const value = Number(event.target.value);
                  if (Number.isInteger(value)) setQuantity(value);
                }}
              />
              <button
                type="button"
                aria-label={`Increase ${product.englishName} quantity`}
                disabled={quantity >= 999}
                onClick={() => setQuantity(quantity + 1)}
              >
                +
              </button>
            </div>
            <div className="product-total">
              <span>{formatCurrency(unitPrice)} each</span>
              <strong>{formatCurrency(total)}</strong>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function ProductSection({
  sectionId,
  headingRef,
  title,
  products,
  selections,
  priceField,
  showStock,
  showExpectedArrival = false,
  expectedStockArrivalsByProduct,
  onSizeChange,
  onQuantityChange,
  onSelectAll,
}) {
  const allSelected = products.length > 0
    && products.every((product) => Number(getSelection(selections, product).quantity) > 0);

  return (
    <section className="catalog-section" id={sectionId} ref={headingRef}>
      <div className="catalog-section-heading">
        <div><p className="eyebrow">PRODUCT MENU</p><h2>{title}</h2></div>
        <label className="select-all">
          <input type="checkbox" checked={allSelected} onChange={(event) => onSelectAll(products, event.target.checked)} />
          <span>{allSelected ? 'Clear all' : 'Select all'}</span>
        </label>
      </div>
      <div className="product-list">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            selection={getSelection(selections, product)}
            priceField={priceField}
            showStock={showStock}
            showExpectedArrival={showExpectedArrival}
            expectedStockArrivalsByProduct={expectedStockArrivalsByProduct}
            onSizeChange={onSizeChange}
            onQuantityChange={onQuantityChange}
          />
        ))}
      </div>
    </section>
  );
}

function MakeOrderButton({ count, onClick, className = '' }) {
  return (
    <div className={`make-order-action ${className}`}>
      <button type="button" className="button button-primary button-wide" disabled={!count} onClick={onClick}>
        <ShoppingCart size={18} />Make Order{count ? ` (${count})` : ''}
      </button>
      {!count && <span className="make-order-hint">Select at least one item.</span>}
    </div>
  );
}

function OrderTotalAction({
  totalLabel,
  total,
  buttonLabel,
  Icon,
  disabled,
  hint,
  buttonType = 'button',
  onClick,
  actionClassName = '',
}) {
  return (
    <>
      <p className="orders-panel-total"><span>{totalLabel}</span><strong>{formatCurrency(total)}</strong></p>
      <div className={`make-order-action ${actionClassName}`}>
        <button type={buttonType} className="button button-primary button-wide" disabled={disabled} onClick={onClick}>
          <Icon size={18} />{buttonLabel}
        </button>
        {disabled && hint && <span className="make-order-hint">{hint}</span>}
      </div>
    </>
  );
}

function CustomerOrderDialog({
  items,
  details,
  errors,
  touched,
  busy,
  error,
  success,
  onChange,
  onBlur,
  onCancel,
  onSubmit,
}) {
  const totalCost = items.reduce((sum, item) => sum + item.variant.customerPrice * item.quantity, 0);
  const totalProfit = items.reduce((sum, item) => (
    sum + (item.variant.customerPrice - item.variant.stockPrice) * item.quantity
  ), 0);

  return (
    <div className="modal-backdrop">
      <form
        className="confirm-modal make-order-card"
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy && !success) onCancel();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="make-order-title"
      >
        <div className="modal-heading">
          <div><p className="eyebrow">ORDER SUMMARY</p><h2 id="make-order-title">Make Order</h2></div>
          <button type="button" className="icon-button" onClick={onCancel} disabled={busy || Boolean(success)} aria-label="Cancel order"><X size={20} /></button>
        </div>
        {success ? (
          <div className="order-success" role="status"><Check size={24} /><strong>{success}</strong></div>
        ) : (
          <>
            <div className="make-order-body">
              <div className="order-items-scroll">
                {items.map(({ product, variant, sizeGrams, quantity }) => (
                  <div className="review-row" key={product.id}>
                    <div>
                      <strong>{product.englishName} · {sizeGrams}g × {quantity}</strong>
                      <span lang="te" className="review-telugu">{product.teluguName}</span>
                    </div>
                    <strong>{formatCurrency(variant.customerPrice * quantity)}</strong>
                  </div>
                ))}
              </div>
              <div className="review-totals">
                <p><span>Total cost</span><strong>{formatCurrency(totalCost)}</strong></p>
                <p><span>Total profit</span><strong className={totalProfit < 0 ? 'negative-value' : 'positive-value'}>{formatCurrency(totalProfit)}</strong></p>
              </div>
              <div className="customer-order-fields">
                <label className="form-field">
                  <span>Customer name</span>
                  <input
                    autoComplete="name"
                    maxLength="100"
                    value={details.name}
                    onChange={(event) => onChange('name', event.target.value)}
                    onBlur={() => onBlur('name')}
                    aria-invalid={Boolean(touched.name && errors.name)}
                    aria-describedby={touched.name && errors.name ? 'customer-name-error' : undefined}
                  />
                  {touched.name && errors.name && <span className="field-error" id="customer-name-error">{errors.name}</span>}
                </label>
                <label className="form-field">
                  <span>Mobile number</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={details.phone}
                    onChange={(event) => onChange('phone', event.target.value)}
                    onBlur={() => onBlur('phone')}
                    aria-invalid={Boolean(touched.phone && errors.phone)}
                    aria-describedby={touched.phone && errors.phone ? 'customer-phone-error' : undefined}
                  />
                  {touched.phone && errors.phone && <span className="field-error" id="customer-phone-error">{errors.phone}</span>}
                </label>
                <label className="form-field">
                  <span>Address</span>
                  <textarea
                    rows="3"
                    maxLength="300"
                    value={details.address}
                    onChange={(event) => onChange('address', event.target.value)}
                    onBlur={() => onBlur('address')}
                    aria-invalid={Boolean(touched.address && errors.address)}
                    aria-describedby={touched.address && errors.address ? 'customer-address-error' : undefined}
                  />
                  {touched.address && errors.address && <span className="field-error" id="customer-address-error">{errors.address}</span>}
                </label>
              </div>
              {error && <p className="form-message error-message" role="alert"><AlertCircle size={18} />{error}</p>}
            </div>
          </>
        )}
        <div className="modal-actions">
          {success
            ? <span className="success-message"><Check size={17} />Order saved</span>
            : <>
              <button type="button" className="button button-outline" onClick={onCancel} disabled={busy}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={busy || CUSTOMER_FIELDS.some((field) => errors[field])}>
                {busy ? 'Saving…' : 'Place Order'}
              </button>
            </>}
        </div>
      </form>
    </div>
  );
}

function StockArrivalDialog({ order, busy, error, onCancel, onConfirm }) {
  return (
    <div className="modal-backdrop">
      <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="arrival-review-title">
        <div className="modal-heading">
          <div><p className="eyebrow">PLEASE REVIEW</p><h2 id="arrival-review-title">Confirm stock received</h2></div>
          <button type="button" className="icon-button" onClick={onCancel} disabled={busy} aria-label="Cancel"><X size={20} /></button>
        </div>
        <p className="subtle-copy">Expected {formatDateTime(order.expectedArrivalAt)}. Confirming adds these packs to inventory.</p>
        <div className="order-items-scroll">
          {order.items.map((item) => (
            <div className="review-row" key={`${item.productId}-${item.sizeGrams}`}>
              <div><strong>{item.productName} · {item.sizeGrams}g × {item.quantity}</strong><span lang="te" className="review-telugu">{item.teluguName}</span></div>
              <strong>{item.quantity} packs</strong>
            </div>
          ))}
        </div>
        {error && <p className="form-message error-message" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button button-outline" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="button button-primary" onClick={onConfirm} disabled={busy}>{busy ? 'Saving…' : 'Add stock to inventory'}</button>
        </div>
      </section>
    </div>
  );
}

function StockOrderConfirmationDialog({
  order,
  arrivalDate,
  arrivalTime,
  minimumArrivalDate,
  minimumArrivalTime,
  busy,
  error,
  onArrivalChange,
  onCancel,
  onConfirm,
}) {
  const total = order.items.reduce((sum, item) => sum + item.lineTotal, 0);

  return (
    <div className="modal-backdrop">
      <section className="confirm-modal stock-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="stock-order-review-title">
        <div className="modal-heading">
          <div><p className="eyebrow">PLEASE REVIEW</p><h2 id="stock-order-review-title">Confirm stock order</h2></div>
          <button type="button" className="icon-button" onClick={onCancel} disabled={busy} aria-label="Back to stock order"><X size={20} /></button>
        </div>
        <p className="subtle-copy stock-confirmation-note">Stock is added only after you confirm the delivery.</p>
        <div className="stock-confirmation-arrival">
          <strong>Expected arrival</strong>
          <span>{formatExpectedArrival(order.expectedArrivalAt)}</span>
        </div>
        <div className="stock-confirmation-fields">
          <label className="form-field">
            <span>Arrival date</span>
            <input
              type="date"
              value={arrivalDate}
              min={minimumArrivalDate}
              onChange={(event) => onArrivalChange('date', event.target.value)}
              required
            />
          </label>
          <label className="form-field">
            <span>Arrival time</span>
            <input
              type="time"
              value={arrivalTime}
              min={arrivalDate === minimumArrivalDate ? minimumArrivalTime.slice(0, 5) : undefined}
              onChange={(event) => onArrivalChange('time', event.target.value)}
              required
            />
          </label>
        </div>
        <div className="order-items-scroll">
          {order.items.map((item) => (
            <div className="review-row" key={`${item.productId}-${item.sizeGrams}`}>
              <div><strong>{item.productName} · {item.sizeGrams}g × {item.quantity}</strong></div>
              <strong>{formatCurrency(item.lineTotal)}</strong>
            </div>
          ))}
        </div>
        <div className="review-totals">
          <p><span>Stock total</span><strong>{formatCurrency(total)}</strong></p>
        </div>
        {error && <p className="form-message error-message" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button button-outline" onClick={onCancel} disabled={busy}>Back</button>
          <button type="button" className="button button-primary" onClick={onConfirm} disabled={busy}>
            {busy ? 'Placing…' : 'Confirm stock order'}
          </button>
        </div>
      </section>
    </div>
  );
}

function PendingStockOrders({ orders, onReceive, now }) {
  if (!orders.length) {
    return <div className="empty-panel"><Package size={28} /><h2>No stock orders yet</h2><p>Supplier orders will appear here with their expected arrival time.</p></div>;
  }
  return (
    <div className="order-list">
      {orders.map((order) => {
        const due = new Date(order.expectedArrivalAt).getTime() <= now;
        return (
          <article className="surface-panel stock-order-card" key={order._id} tabIndex={0}>
            <div className="stock-order-heading">
              <div><p className="eyebrow">{order.status === 'arrived' ? 'RECEIVED' : due ? 'ARRIVAL DUE' : 'PENDING'}</p><h2>Stock order</h2></div>
              <span className={`status-pill ${order.status === 'arrived' ? 'status-complete' : due ? 'status-due' : ''}`}>
                {order.status === 'arrived' ? 'Received' : due ? 'Confirm arrival' : 'Waiting'}
              </span>
            </div>
            <p className="arrival-time">
              {order.status === 'arrived' ? `Received ${formatDateTime(order.arrivedAt)}` : `Expected ${formatDateTime(order.expectedArrivalAt)}`}
            </p>
            <div className="review-list">
              {order.items.map((item) => (
                <div className="review-row" key={`${item.productId}-${item.sizeGrams}`}>
                  <div><strong>{item.productName} · {item.sizeGrams}g × {item.quantity}</strong><span lang="te" className="review-telugu">{item.teluguName}</span></div>
                  <strong>{formatCurrency(item.lineTotal)}</strong>
                </div>
              ))}
            </div>
            <div className="stock-order-footer">
              <strong>Supplier total {formatCurrency(order.totalCost)}</strong>
              {order.status === 'pending' && due && <button type="button" className="button button-primary" onClick={() => onReceive(order)}>Mark as arrived</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function localDateTimeValue(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function App() {
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('orders');
  const [activeSection, setActiveSection] = useState('pickles');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [stockOrders, setStockOrders] = useState([]);
  const [customerSelection, setCustomerSelection] = useState({});
  const [stockSelection, setStockSelection] = useState({});
  const [customerDetails, setCustomerDetails] = useState(INITIAL_CUSTOMER_DETAILS);
  const [touchedCustomerFields, setTouchedCustomerFields] = useState({});
  const [arrivalAt, setArrivalAt] = useState(() => `${localDateTimeValue(new Date()).split('T')[0]}T14:00`);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [stockOrderError, setStockOrderError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewOrder, setReviewOrder] = useState(false);
  const [stockOrderDraft, setStockOrderDraft] = useState(null);
  const [arrivalOrder, setArrivalOrder] = useState(null);
  const [orderSuccess, setOrderSuccess] = useState('');
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [toast, setToast] = useState('');
  const customerListRef = useRef(null);
  const pendingScrollSection = useRef(null);
  const [arrivalDate, arrivalTime] = arrivalAt.split('T');
  const [minimumArrivalDate, minimumArrivalTime] = localDateTimeValue(new Date()).split('T');

  async function refreshData() {
    const [nextProducts, nextStockOrders] = await Promise.all([getProducts(), getStockOrders()]);
    setProducts(nextProducts);
    setStockOrders(nextStockOrders);
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        await refreshData();
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not connect to PickRush.');
      } finally {
        if (active) setLoading(false);
      }
    }
    initialize();
    return () => { active = false; };
  }, []);

  const modalOpen = reviewOrder || Boolean(stockOrderDraft) || Boolean(arrivalOrder);
  useEffect(() => {
    if (!modalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [modalOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (page !== 'orders' || !pendingScrollSection.current) return;
    const sectionId = pendingScrollSection.current;
    pendingScrollSection.current = null;
    requestAnimationFrame(() => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [page]);

  const productsByCategory = useMemo(() => ({
    pickle: products.filter((product) => product.category === 'pickle'),
    podi: products.filter((product) => product.category === 'podi'),
  }), [products]);

  const expectedStockArrivalsByProduct = useMemo(() => {
    const arrivalsByProduct = new Map();
    for (const order of stockOrders) {
      if (order.status !== 'pending') continue;
      const expectedArrival = new Date(order.expectedArrivalAt);
      if (!Number.isFinite(expectedArrival.getTime())) continue;
      for (const item of order.items) {
        let productArrivals = arrivalsByProduct.get(item.productId);
        if (!productArrivals) {
          productArrivals = new Map();
          arrivalsByProduct.set(item.productId, productArrivals);
        }
        const currentArrival = productArrivals.get(item.sizeGrams);
        if (!currentArrival || expectedArrival < currentArrival) {
          productArrivals.set(item.sizeGrams, expectedArrival);
        }
      }
    }
    return arrivalsByProduct;
  }, [stockOrders]);

  const customerItems = useMemo(() => Object.entries(customerSelection).flatMap(([productId, selection]) => {
    const product = products.find((item) => item.id === productId);
    const quantity = Number(selection.quantity) || 0;
    const variant = getVariant(product, selection.sizeGrams);
    return product && variant && quantity > 0
      ? [{ product, variant, sizeGrams: selection.sizeGrams, quantity }]
      : [];
  }), [customerSelection, products]);

  const selectedStockItems = useMemo(() => Object.entries(stockSelection).flatMap(([productId, selection]) => {
    const product = products.find((item) => item.id === productId);
    const quantity = Number(selection.quantity) || 0;
    const variant = getVariant(product, selection.sizeGrams);
    return product && variant && quantity > 0
      ? [{ product, variant, sizeGrams: selection.sizeGrams, quantity }]
      : [];
  }), [stockSelection, products]);

  const customerErrors = validateCustomerDetails(customerDetails);
  const customerFormValid = CUSTOMER_FIELDS.every((field) => !customerErrors[field]);
  const customerTotal = customerItems.reduce((sum, item) => sum + item.variant.customerPrice * item.quantity, 0);
  const stockTotal = selectedStockItems.reduce((sum, item) => sum + item.variant.stockPrice * item.quantity, 0);
  const arrivalSummary = Number.isFinite(new Date(`${arrivalDate}T${arrivalTime}:00+05:30`).getTime())
    ? formatDateTime(new Date(`${arrivalDate}T${arrivalTime}:00+05:30`))
    : 'Choose arrival date and time';

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  }

  function navigatePage(nextPage) {
    setPage(nextPage);
    setSidebarOpen(false);
    setFormError('');
  }

  function navigateToSection(sectionId) {
    setActiveSection(sectionId);
    setSidebarOpen(false);
    if (page !== 'orders') {
      pendingScrollSection.current = sectionId;
      setPage('orders');
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function updateActiveSection() {
    const scrollRoot = customerListRef.current;
    if (!scrollRoot) return;
    const rootTop = scrollRoot.getBoundingClientRect().top + 20;
    const sections = ['pickles-section', 'podis-section'];
    let visibleSection = 'pickles';
    for (const sectionId of sections) {
      const section = document.getElementById(sectionId);
      if (section && section.getBoundingClientRect().top <= rootTop) {
        visibleSection = sectionId === 'pickles-section' ? 'pickles' : 'podis';
      }
    }
    setActiveSection(visibleSection);
  }

  function changeQuantity(setSelections, product, value) {
    const quantity = value === '' ? '' : Math.min(999, Math.max(0, Number(value) || 0));
    setSelections((current) => ({
      ...current,
      [product.id]: {
        ...getSelection(current, product),
        quantity,
      },
    }));
  }

  function changeSize(setSelections, product, sizeGrams) {
    setSelections((current) => ({
      ...current,
      [product.id]: {
        ...getSelection(current, product),
        sizeGrams,
      },
    }));
  }

  function changeArrivalPart(part, value) {
    setArrivalAt((current) => {
      const [date, time] = current.split('T');
      return part === 'date' ? `${value}T${time}` : `${date}T${value}`;
    });
  }

  function changeDraftArrivalPart(part, value) {
    const [date, time] = arrivalAt.split('T');
    const nextArrivalAt = part === 'date' ? `${value}T${time}` : `${date}T${value}`;
    const expectedArrivalAt = new Date(`${nextArrivalAt}:00+05:30`);
    setArrivalAt(nextArrivalAt);
    setStockOrderDraft((current) => current && ({
      ...current,
      expectedArrivalAt: Number.isFinite(expectedArrivalAt.getTime())
        ? expectedArrivalAt.toISOString()
        : null,
    }));
    setStockOrderError('');
  }

  function selectAll(setSelections, sectionProducts, selected) {
    setSelections((current) => {
      const next = { ...current };
      for (const product of sectionProducts) {
        next[product.id] = {
          sizeGrams: getDefaultSize(product),
          quantity: selected ? 1 : 0,
        };
      }
      return next;
    });
  }

  async function retryConnection() {
    setLoading(true);
    setError('');
    try {
      await refreshData();
    } catch (requestError) {
      setError(requestError.message || 'Could not connect to PickRush.');
    } finally {
      setLoading(false);
    }
  }

  function openMakeOrder() {
    if (!customerItems.length) return;
    setActionError('');
    setOrderSuccess('');
    setReviewOrder(true);
  }

  function updateCustomerField(field, value) {
    setCustomerDetails((current) => ({ ...current, [field]: value }));
  }

  function touchCustomerField(field) {
    setTouchedCustomerFields((current) => ({ ...current, [field]: true }));
  }

  async function saveCustomerOrder(event) {
    event.preventDefault();
    setTouchedCustomerFields(Object.fromEntries(CUSTOMER_FIELDS.map((field) => [field, true])));
    if (!customerFormValid || !customerItems.length) return;
    if (customerItems.some(({ variant, quantity }) => quantity > variant.availableQuantity)) {
      setActionError('One or more quantities exceed available stock. Reduce the quantity or receive more stock first.');
      return;
    }

    setBusy(true);
    setActionError('');
    try {
      const result = await createCustomerOrder({
        customerName: customerDetails.name.trim(),
        phone: normalizePhone(customerDetails.phone),
        address: customerDetails.address.trim(),
        items: customerItems.map(({ product, sizeGrams, quantity }) => ({
          productId: product.id,
          sizeGrams,
          quantity,
        })),
      });
      setCustomerSelection({});
      setCustomerDetails(INITIAL_CUSTOMER_DETAILS);
      setTouchedCustomerFields({});
      setOrderSuccess(`Order placed for ${result.order.customerName}.`);
      try {
        await refreshData();
      } catch {
        setError('The order was saved, but inventory could not be refreshed. Reload the page to see current stock.');
      }
      window.setTimeout(() => {
        setReviewOrder(false);
        setOrderSuccess('');
        setActiveSection('pickles');
      }, 1200);
    } catch (requestError) {
      setActionError(requestError.message || 'The order could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  function submitStockOrder(event) {
    event.preventDefault();
    setFormError('');
    if (!selectedStockItems.length) return setFormError('Select at least one stock item.');
    const expectedArrivalAt = new Date(`${arrivalDate}T${arrivalTime}:00+05:30`);
    if (!Number.isFinite(expectedArrivalAt.getTime()) || expectedArrivalAt.getTime() <= Date.now()) {
      setFormError('Choose a future arrival date and time.');
      setScheduleOpen(true);
      return;
    }

    setStockOrderError('');
    setStockOrderDraft({
      expectedArrivalAt: expectedArrivalAt.toISOString(),
      items: selectedStockItems.map(({ product, variant, sizeGrams, quantity }) => ({
        productId: product.id,
        productName: product.englishName,
        sizeGrams,
        quantity,
        lineTotal: variant.stockPrice * quantity,
      })),
    });
  }

  async function confirmStockOrder() {
    if (!stockOrderDraft) return;
    const expectedArrivalAt = new Date(stockOrderDraft.expectedArrivalAt);
    if (!Number.isFinite(expectedArrivalAt.getTime()) || expectedArrivalAt.getTime() <= Date.now()) {
      setStockOrderError('Choose a future arrival date and time.');
      return;
    }

    setBusy(true);
    setStockOrderError('');
    try {
      const result = await createStockOrder({
        expectedArrivalAt: stockOrderDraft.expectedArrivalAt,
        items: stockOrderDraft.items.map(({ productId, sizeGrams, quantity }) => ({
          productId,
          sizeGrams,
          quantity,
        })),
      });
      const savedOrder = result.order;
      setStockOrders((current) => [
        ...current.filter((order) => order._id !== savedOrder._id),
        savedOrder,
      ].sort((first, second) => new Date(first.expectedArrivalAt) - new Date(second.expectedArrivalAt)));
      setStockSelection({});
      setStockOrderDraft(null);
      showToast(`Stock order placed for ${formatDateTime(savedOrder.expectedArrivalAt)}.`);
      try {
        await refreshData();
      } catch {
        setError('The stock order was saved, but the order list could not be refreshed.');
      }
    } catch (requestError) {
      setStockOrderError(requestError.message || 'The stock order could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmArrival() {
    if (!arrivalOrder) return;
    setBusy(true);
    setActionError('');
    try {
      await confirmStockArrival(arrivalOrder._id);
      setArrivalOrder(null);
      showToast('Stock received and added to inventory.');
      try {
        await refreshData();
      } catch {
        setError('Stock was received, but inventory could not be refreshed.');
      }
    } catch (requestError) {
      setActionError(requestError.message || 'Could not confirm stock arrival.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="connection-screen"><section className="surface-panel"><h1>Loading PickRush</h1><p>Connecting to your catalog and inventory.</p></section></main>;
  }

  if (error && !products.length) {
    return (
      <main className="connection-screen">
        <section className="surface-panel connection-panel">
          <div className="brand-mark"><Package size={24} /></div>
          <p className="eyebrow">PICKRUSH PICKLE &amp; PODI</p>
          <h1>PickRush is unavailable</h1>
          <p className="form-message error-message" role="alert">{error}</p>
          <button type="button" className="button button-primary" onClick={retryConnection}>Try again</button>
        </section>
      </main>
    );
  }

  const pageTitles = {
    orders: ['Orders', 'Choose pack sizes and quantities, then make an order.'],
    dashboard: ['Dashboard', 'Sales, inventory, order history, and upcoming reminders.'],
    stock: ['Stock Order', 'Choose supplier quantities and schedule the expected arrival.'],
    pending: ['Pending Stock', 'Confirm each delivery after its expected time.'],
  };
  const heading = pageTitles[page];

  return (
    <div className={`app-shell ${modalOpen ? 'modal-open' : ''}`}>
      {sidebarOpen && <button type="button" className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation" aria-hidden={modalOpen} inert={modalOpen ? '' : undefined}>
        <a className="brand sidebar-brand" href="#pickles-section" onClick={(event) => { event.preventDefault(); navigateToSection('pickles-section'); }}>
          <span className="brand-mark"><Package size={21} /></span>
          <span><strong>PickRush</strong><small>Pickle &amp; Podi ordering</small></span>
        </a>
        <button type="button" className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={21} /></button>
        <p className="sidebar-caption">PICKRUSH</p>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <button type="button" className={`sidebar-link ${page === 'orders' ? 'active' : ''}`} onClick={() => navigatePage('orders')}><Package size={19} /><span>Orders</span></button>
          <button type="button" className={`sidebar-link ${page === 'dashboard' ? 'active' : ''}`} onClick={() => navigatePage('dashboard')}><Boxes size={19} /><span>Dashboard</span></button>
          <button type="button" className={`sidebar-link ${page === 'stock' ? 'active' : ''}`} onClick={() => navigatePage('stock')}><Truck size={19} /><span>Stock Order</span></button>
          <button type="button" className={`sidebar-link ${page === 'pending' ? 'active' : ''}`} onClick={() => navigatePage('pending')}><ClipboardCheck size={19} /><span>Pending Stock</span></button>
          {page === 'orders' && (
            <>
              <div className="sidebar-divider" />
              <p className="sidebar-caption">ORDER SECTIONS</p>
              <button type="button" className={`sidebar-link sidebar-section-link ${activeSection === 'pickles' ? 'active' : ''}`} onClick={() => navigateToSection('pickles-section')}><Package size={19} /><span>Pickles</span></button>
              <button type="button" className={`sidebar-link sidebar-section-link ${activeSection === 'podis' ? 'active' : ''}`} onClick={() => navigateToSection('podis-section')}><Boxes size={19} /><span>Podis</span></button>
            </>
          )}
        </nav>
        <div className="sidebar-make-order">
          <MakeOrderButton count={customerItems.length} onClick={openMakeOrder} />
        </div>
      </aside>

      <div className="app-content" aria-hidden={modalOpen} inert={modalOpen ? '' : undefined}>
        <header className="desktop-topbar"><strong>PickRush</strong><span className="desktop-view-title">· {heading[0]}</span></header>
        <header className="mobile-topbar">
          <button type="button" className="mobile-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={23} /></button>
          <strong>PickRush <span>· {heading[0]}</span></strong>
        </header>
        <main className="page-content">
          <div className="page-heading">
            <div><p className="eyebrow">DAYBOOK ORDER DESK</p><h1>{heading[0]}</h1><p>{heading[1]}</p></div>
            {page === 'orders' && <span className="catalog-count">{products.length} products</span>}
          </div>
          {error && <p className="form-message error-message page-error" role="alert"><AlertCircle size={18} />{error}</p>}

          {page === 'orders' && (
            <div className="orders-layout">
              <div className="product-list-scroll customer-list-scroll" ref={customerListRef} onScroll={updateActiveSection}>
                <ProductSection
                  sectionId="pickles-section"
                  title="Pickles"
                  products={productsByCategory.pickle}
                  selections={customerSelection}
                  priceField="customerPrice"
                  showStock
                  onSizeChange={(product, size) => changeSize(setCustomerSelection, product, size)}
                  onQuantityChange={(product, value) => changeQuantity(setCustomerSelection, product, value)}
                  onSelectAll={(items, selected) => selectAll(setCustomerSelection, items, selected)}
                />
                <ProductSection
                  sectionId="podis-section"
                  title="Podis"
                  products={productsByCategory.podi}
                  selections={customerSelection}
                  priceField="customerPrice"
                  showStock
                  onSizeChange={(product, size) => changeSize(setCustomerSelection, product, size)}
                  onQuantityChange={(product, value) => changeQuantity(setCustomerSelection, product, value)}
                  onSelectAll={(items, selected) => selectAll(setCustomerSelection, items, selected)}
                />
                <div className="product-list-footer">
                  <MakeOrderButton count={customerItems.length} onClick={openMakeOrder} />
                </div>
              </div>
              <aside className="orders-action-panel surface-panel" aria-label="Selected order summary">
                <p className="eyebrow">CURRENT ORDER</p>
                <p className="orders-panel-count">{customerItems.length} selected items</p>
                <OrderTotalAction
                  totalLabel="Customer total"
                  total={customerTotal}
                  buttonLabel={`Make Order${customerItems.length ? ` (${customerItems.length})` : ''}`}
                  Icon={ShoppingCart}
                  disabled={!customerItems.length}
                  hint="Select at least one item."
                  onClick={openMakeOrder}
                  actionClassName="orders-panel-button"
                />
              </aside>
            </div>
          )}

          {page === 'dashboard' && (
            <Dashboard
              pendingStockOrders={stockOrders}
              onReceiveStockArrival={(order) => { setActionError(''); setArrivalOrder(order); }}
            />
          )}

          {page === 'stock' && (
            <form className="stock-page-layout" onSubmit={submitStockOrder}>
              <div className="product-list-scroll stock-product-scroll">
                <ProductSection
                  sectionId="stock-pickles"
                  title="Pickles"
                  products={productsByCategory.pickle}
                  selections={stockSelection}
                  priceField="stockPrice"
                  showExpectedArrival
                  expectedStockArrivalsByProduct={expectedStockArrivalsByProduct}
                  onSizeChange={(product, size) => changeSize(setStockSelection, product, size)}
                  onQuantityChange={(product, value) => changeQuantity(setStockSelection, product, value)}
                  onSelectAll={(items, selected) => selectAll(setStockSelection, items, selected)}
                />
                <ProductSection
                  sectionId="stock-podis"
                  title="Podis"
                  products={productsByCategory.podi}
                  selections={stockSelection}
                  priceField="stockPrice"
                  showExpectedArrival
                  expectedStockArrivalsByProduct={expectedStockArrivalsByProduct}
                  onSizeChange={(product, size) => changeSize(setStockSelection, product, size)}
                  onQuantityChange={(product, value) => changeQuantity(setStockSelection, product, value)}
                  onSelectAll={(items, selected) => selectAll(setStockSelection, items, selected)}
                />
                <section className={`stock-schedule-disclosure ${scheduleOpen ? 'schedule-open' : ''}`}>
                  <button
                    type="button"
                    className="stock-schedule-toggle"
                    aria-expanded={scheduleOpen}
                    aria-controls="stock-schedule-fields"
                    onClick={() => setScheduleOpen((open) => !open)}
                  >
                    <span><Truck size={17} />Delivery schedule</span>
                    <span className="stock-schedule-summary">{arrivalSummary}<ChevronRight size={17} /></span>
                  </button>
                  {scheduleOpen && (
                    <div className="stock-schedule-content" id="stock-schedule-fields">
                      <p className="subtle-copy">Stock is added only after you confirm the delivery.</p>
                      <div className="stock-datetime-fields">
                        <label className="form-field"><span>Arrival date</span><input type="date" value={arrivalDate} min={minimumArrivalDate} onChange={(event) => changeArrivalPart('date', event.target.value)} required /></label>
                        <label className="form-field"><span>Arrival time</span><input type="time" value={arrivalTime} min={arrivalDate === minimumArrivalDate ? minimumArrivalTime.slice(0, 5) : undefined} onChange={(event) => changeArrivalPart('time', event.target.value)} required /></label>
                      </div>
                      {formError && <p className="form-message error-message" role="alert"><AlertCircle size={18} />{formError}</p>}
                    </div>
                  )}
                </section>
              </div>
              <div className="stock-order-action-bar surface-panel" aria-label="Stock order summary">
                <OrderTotalAction
                  totalLabel="Stock total"
                  total={stockTotal}
                  buttonLabel={busy ? 'Saving…' : 'Place stock order'}
                  Icon={Truck}
                  disabled={busy || !selectedStockItems.length}
                  hint={!selectedStockItems.length ? 'Select at least one item.' : ''}
                  buttonType="submit"
                  actionClassName="stock-action-button"
                />
              </div>
            </form>
          )}

          {page === 'pending' && (
            <div className="other-page-scroll">
              <PendingStockOrders
                orders={stockOrders}
                now={currentTime}
                onReceive={(order) => { setActionError(''); setArrivalOrder(order); }}
              />
            </div>
          )}
        </main>
      </div>

      {reviewOrder && (
        <CustomerOrderDialog
          items={customerItems}
          details={customerDetails}
          errors={customerErrors}
          touched={touchedCustomerFields}
          busy={busy}
          error={actionError}
          success={orderSuccess}
          onChange={updateCustomerField}
          onBlur={touchCustomerField}
          onCancel={() => { if (!busy && !orderSuccess) setReviewOrder(false); }}
          onSubmit={saveCustomerOrder}
        />
      )}

      {stockOrderDraft && (
        <StockOrderConfirmationDialog
          order={stockOrderDraft}
          arrivalDate={arrivalDate}
          arrivalTime={arrivalTime}
          minimumArrivalDate={minimumArrivalDate}
          minimumArrivalTime={minimumArrivalTime}
          busy={busy}
          error={stockOrderError}
          onArrivalChange={changeDraftArrivalPart}
          onCancel={() => { if (!busy) { setStockOrderDraft(null); setStockOrderError(''); } }}
          onConfirm={confirmStockOrder}
        />
      )}

      {arrivalOrder && (
        <StockArrivalDialog
          order={arrivalOrder}
          busy={busy}
          error={actionError}
          onCancel={() => { if (!busy) setArrivalOrder(null); }}
          onConfirm={confirmArrival}
        />
      )}

      {toast && <div className="toast" role="status" aria-live="polite"><Check size={18} />{toast}<ChevronRight size={16} /></div>}
    </div>
  );
}

export default App;
