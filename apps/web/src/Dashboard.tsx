import { useEffect, useState } from 'react';

type Monitor = { id: string; productId: string; targetPrice: number | null; status: string; intervalMinutes: number; nextCheckAt: string };
type Product = { id: string; marketplace: string; url: string; title: string | null };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: 'include', ...init });
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Request failed');
  return data;
}

export function Dashboard() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [error, setError] = useState('');

  async function refresh() {
    const [productData, monitorData] = await Promise.all([
      api<{ products: Product[] }>('/api/products'), api<{ monitors: Monitor[] }>('/api/monitors'),
    ]);
    setProducts(productData.products); setMonitors(monitorData.monitors);
  }

  useEffect(() => { if (loggedIn) void refresh(); }, [loggedIn]);

  if (!loggedIn) return <main className="shell"><section className="card"><h1>Price Monitor</h1><p>Sign in to manage your product alerts.</p><form onSubmit={async (event) => { event.preventDefault(); setError(''); try { await api('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) }); setLoggedIn(true); } catch (e) { setError(e instanceof Error ? e.message : 'Login failed'); } }}><label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} /></label><label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label><button>Sign in</button>{error && <p role="alert">{error}</p>}</form></section></main>;

  return <main className="shell"><header><div><p className="eyebrow">PERSONAL PRICE RADAR</p><h1>Your monitors</h1></div><button className="secondary" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); setLoggedIn(false); }}>Sign out</button></header><section className="card"><h2>Add a product URL</h2><form className="add-form" onSubmit={async (event) => { event.preventDefault(); setError(''); try { await api('/api/products', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url, targetPrice: targetPrice ? Number(targetPrice) : null, intervalMinutes: 360, notifyOnDecrease: true }) }); setUrl(''); setTargetPrice(''); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not add product'); } }}><input required placeholder="Amazon, Flipkart, or Myntra URL" value={url} onChange={(e) => setUrl(e.target.value)} /><input type="number" min="0" step="0.01" placeholder="Target ₹" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} /><button>Add monitor</button></form>{error && <p role="alert">{error}</p>}</section><section className="grid">{monitors.map((monitor) => { const product = products.find((item) => item.id === monitor.productId); return <article className="card monitor" key={monitor.id}><div className="status-row"><span className={`status ${monitor.status}`}>{monitor.status}</span><span>Every {monitor.intervalMinutes / 60}h</span></div><h2>{product?.title ?? product?.url ?? 'Monitored product'}</h2><p>{product?.marketplace ?? 'Marketplace'} · Target {monitor.targetPrice == null ? 'not set' : `₹${monitor.targetPrice}`}</p><p className="muted">Next check: {new Date(monitor.nextCheckAt).toLocaleString()}</p><div className="actions"><button onClick={async () => { await api(`/api/monitors/${monitor.id}/${monitor.status === 'paused' ? 'resume' : 'pause'}`, { method: 'POST' }); await refresh(); }}>{monitor.status === 'paused' ? 'Resume' : 'Pause'}</button><button className="secondary" onClick={async () => { const data = await api<{ observations: unknown[] }>(`/api/monitors/${monitor.id}/history`); window.alert(`${data.observations.length} observations recorded`); }}>View history</button></div></article>})}</section>{monitors.length === 0 && <section className="empty"><h2>No monitors yet</h2><p>Add a product URL above to start watching its price.</p></section>}</main>;
}
