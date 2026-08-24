import { FormEvent, useEffect, useState } from 'react';

type Monitor = {
  id: string;
  productId: string;
  targetPrice: number | null;
  status: 'active' | 'paused' | 'degraded' | 'deleted';
  intervalMinutes: number;
  nextCheckAt: string;
};
type Product = { id: string; marketplace: string; url: string; title: string | null };
type Recipient = { id: string; displayName: string; phoneNumber: string; enabled: boolean };
type Feedback = { tone: 'error' | 'success'; message: string } | null;

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: 'include', ...init });
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Request failed');
  return data;
}

function displayStatus(status: Monitor['status']) {
  return {
    active: ['●', 'Watching'],
    paused: ['Ⅱ', 'Paused'],
    degraded: ['!', 'Needs attention'],
    deleted: ['×', 'Deleted'],
  }[status];
}

export function Dashboard() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [whatsappState, setWhatsappState] = useState('Not connected');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh() {
    const [productData, monitorData, recipientData, statusData] = await Promise.all([
      api<{ products: Product[] }>('/api/products'),
      api<{ monitors: Monitor[] }>('/api/monitors'),
      api<{ recipients: Recipient[] }>('/api/whatsapp/recipients'),
      api<{ status: { connected: boolean; state: string } }>('/api/whatsapp/status'),
    ]);
    setProducts(productData.products);
    setMonitors(monitorData.monitors);
    setRecipients(recipientData.recipients);
    setWhatsappState(statusData.status.connected ? 'Connected' : statusData.status.state);
  }

  async function runAction(action: () => Promise<void>, successMessage?: string) {
    setFeedback(null);
    setLoading(true);
    try {
      await action();
      if (successMessage) setFeedback({ tone: 'success', message: successMessage });
    } catch (error) {
      setFeedback({ tone: 'error', message: error instanceof Error ? error.message : 'Something went wrong' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!loggedIn) return;
    void runAction(refresh);
  }, [loggedIn]);

  if (!loggedIn) {
    return (
      <main className="auth-shell">
        <section className="auth-panel" aria-labelledby="login-title">
          <div className="brand-mark" aria-hidden="true">↘</div>
          <p className="kicker">PRICE MONITOR / PRIVATE</p>
          <h1 id="login-title">Know when it’s worth buying.</h1>
          <p className="lede">Track public prices quietly. Get a WhatsApp message when the number moves in your direction.</p>
          <form onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void runAction(async () => {
              await api('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
              setLoggedIn(true);
            });
          }}>
            <label htmlFor="login-username">Username</label>
            <input id="login-username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
            <label htmlFor="login-password">Password</label>
            <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button disabled={loading}>{loading ? 'Checking…' : 'Open dashboard'} <span aria-hidden="true">↗</span></button>
          </form>
          {feedback && <p className={`feedback ${feedback.tone}`} role="alert">{feedback.message}</p>}
        </section>
        <p className="auth-note">A personal control room for better-timed purchases.</p>
      </main>
    );
  }

  async function addMonitor(event: FormEvent) {
    event.preventDefault();
    await runAction(async () => {
      await api('/api/products', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url, targetPrice: targetPrice ? Number(targetPrice) : null, intervalMinutes: 360, notifyOnDecrease: true }) });
      setUrl('');
      setTargetPrice('');
      await refresh();
    }, 'Monitor added. The first public price check will appear shortly.');
  }

  async function addRecipient(event: FormEvent) {
    event.preventDefault();
    await runAction(async () => {
      await api('/api/whatsapp/recipients', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ displayName: recipientName, phoneNumber: recipientPhone }) });
      setRecipientName('');
      setRecipientPhone('');
      await refresh();
    }, 'WhatsApp recipient added.');
  }

  async function toggleMonitor(monitor: Monitor) {
    setBusyId(monitor.id);
    await runAction(async () => {
      await api(`/api/monitors/${monitor.id}/${monitor.status === 'paused' ? 'resume' : 'pause'}`, { method: 'POST' });
      await refresh();
    });
    setBusyId(null);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="wordmark"><span aria-hidden="true">↘</span> price monitor</div>
        <div className="topbar-actions">
          <span className="live-indicator"><span aria-hidden="true">●</span> Local workspace</span>
          <button className="button-quiet" onClick={() => void runAction(async () => { await api('/api/auth/logout', { method: 'POST' }); setLoggedIn(false); })}>Sign out</button>
        </div>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <div>
          <p className="kicker">YOUR WATCHLIST</p>
          <h1 id="page-title">Buy at the<br /><em>right number.</em></h1>
        </div>
        <p className="intro-copy">A quiet watch over the products you want. We’ll check the public price every six hours and let you know when it changes.</p>
      </section>

      {feedback && <div className={`feedback banner ${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}><span aria-hidden="true">{feedback.tone === 'error' ? '!' : '✓'}</span>{feedback.message}</div>}

      <section className="add-section" aria-labelledby="add-title">
        <div className="section-heading"><span className="step-number" aria-hidden="true">01</span><div><h2 id="add-title">Start watching</h2><p>Paste a product link from Amazon, Flipkart, or Myntra.</p></div></div>
        <form className="watch-form" onSubmit={(event) => void addMonitor(event)}>
          <div className="field field-url"><label htmlFor="product-url">Product URL</label><input id="product-url" required type="url" placeholder="https://…" value={url} onChange={(event) => setUrl(event.target.value)} /></div>
          <div className="field field-target"><label htmlFor="target-price">Target price <span>(optional)</span></label><div className="price-input"><span aria-hidden="true">₹</span><input id="target-price" type="number" min="0" step="0.01" placeholder="Any drop" value={targetPrice} onChange={(event) => setTargetPrice(event.target.value)} /></div></div>
          <button disabled={loading}>{loading ? 'Adding…' : 'Add to watchlist'} <span aria-hidden="true">↗</span></button>
        </form>
      </section>

      <div className="content-grid">
        <section aria-labelledby="monitors-title">
          <div className="section-heading compact"><span className="step-number" aria-hidden="true">02</span><div><h2 id="monitors-title">Your monitors <span className="count">{monitors.length}</span></h2><p>Last known state for each product.</p></div></div>
          {monitors.length === 0 ? <div className="empty-state"><span className="empty-icon" aria-hidden="true">⌁</span><h3>Your watchlist is clear.</h3><p>Add a product above and we’ll start building its price history.</p></div> : <div className="monitor-list">{monitors.map((monitor) => {
            const product = products.find((item) => item.id === monitor.productId);
            const [icon, label] = displayStatus(monitor.status);
            return <article className="monitor-row" key={monitor.id}><div className="monitor-main"><div className={`status ${monitor.status}`}><span aria-hidden="true">{icon}</span>{label}</div><h3>{product?.title ?? 'Product awaiting first check'}</h3><a href={product?.url} target="_blank" rel="noreferrer">{product?.marketplace ?? 'Marketplace'} <span aria-hidden="true">↗</span></a></div><div className="monitor-meta"><div><span>Target</span><strong>{monitor.targetPrice == null ? 'Any drop' : `₹${monitor.targetPrice.toLocaleString('en-IN')}`}</strong></div><div><span>Next check</span><strong>{new Date(monitor.nextCheckAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</strong></div></div><div className="monitor-actions"><button disabled={busyId === monitor.id} className="button-quiet" onClick={() => void toggleMonitor(monitor)}>{busyId === monitor.id ? 'Updating…' : monitor.status === 'paused' ? 'Resume' : 'Pause'}</button><button className="button-quiet" onClick={() => void runAction(async () => { const data = await api<{ observations: unknown[] }>(`/api/monitors/${monitor.id}/history`); setFeedback({ tone: 'success', message: `${data.observations.length} price observations recorded.` }); })}>History</button></div></article>;
          })}</div>}
        </section>

        <aside className="delivery-panel" aria-labelledby="delivery-title"><div className="section-heading compact"><span className="step-number" aria-hidden="true">03</span><div><h2 id="delivery-title">Delivery</h2><p>Where alerts go.</p></div></div><div className="connection"><span className={`connection-dot ${whatsappState === 'Connected' ? 'connected' : ''}`} aria-hidden="true" /><div><strong>{whatsappState}</strong><span>OpenWA connection</span></div></div><form className="recipient-form" onSubmit={(event) => void addRecipient(event)}><div className="field"><label htmlFor="recipient-name">Name</label><input id="recipient-name" required placeholder="Your name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} /></div><div className="field"><label htmlFor="recipient-phone">WhatsApp number</label><input id="recipient-phone" required inputMode="tel" placeholder="919999999999" value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} /></div><button disabled={loading}>{loading ? 'Adding…' : 'Add recipient'}</button></form>{recipients.length > 0 && <ul className="recipient-list" aria-label="WhatsApp recipients">{recipients.map((recipient) => <li key={recipient.id}><span><strong>{recipient.displayName}</strong><small>{recipient.phoneNumber}</small></span><button className="button-quiet" onClick={() => void runAction(async () => { await api('/api/whatsapp/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phoneNumber: recipient.phoneNumber, text: 'Price Monitor test notification' }) }); }, `Test sent to ${recipient.displayName}.`)}>Test</button></li>)}</ul>}</aside>
      </div>
      <footer><span>Default delivery pincode <strong>395007</strong></span><span>Checks are public-page snapshots · every 6 hours</span></footer>
    </main>
  );
}
