import { useEffect, useRef, useState } from 'react';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const INGREDIENTS_ENDPOINT = '/ingredients/api/';

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : '';
}

function getRootEl() {
  return document.getElementById('root') || document.getElementById('fridge-root');
}

function getPageMode() {
  const mode = getRootEl()?.dataset?.mode;
  if (mode === 'mine' || mode === 'detail') return mode;
  return 'admin';
}

function getPageFridgeId() {
  const raw = getRootEl()?.dataset?.fridgeId;
  return raw ? Number(raw) : null;
}

function getStockIndicator(quantity) {
  const qty = Number(quantity) || 0;
  if (qty >= 5) {
    return { level: 'high', label: 'In stock', color: '#198754', bg: '#e9f7ef', symbol: '●' };
  }
  if (qty >= 2) {
    return { level: 'low', label: 'Low', color: '#b58100', bg: '#fff9e6', symbol: '▲' };
  }
  return { level: 'critical', label: 'Very little', color: '#dc3545', bg: '#fdecea', symbol: '▼' };
}

function StockLevelIcon({ quantity }) {
  const { label, color, bg, symbol } = getStockIndicator(quantity);
  return (
    <span
      title={`${label} (${quantity})`}
      aria-label={label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.15rem 0.5rem',
        borderRadius: '999px',
        fontSize: '0.8rem',
        fontWeight: 600,
        color,
        background: bg,
      }}
    >
      <span aria-hidden="true">{symbol}</span>
      <span>{label}</span>
    </span>
  );
}

function buildHeaders({ includeJson = false, includeCsrf = false, includeAuth = true } = {}) {
  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (includeCsrf) {
    const csrfToken = getCookie('csrftoken');
    if (csrfToken) headers['X-CSRFToken'] = csrfToken;
  }
  if (includeAuth) {
    const token = localStorage.getItem('accessToken');
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function tryRefreshAccessToken() {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_URL}/accounts/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.access) {
      localStorage.setItem('accessToken', data.access);
      return data.access;
    }
  } catch {
    // Fall through to null
  }
  return null;
}

async function authFetch(url, options = {}) {
  const { headers: customHeaders = {}, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  let response = await fetch(url, {
    ...rest,
    credentials: 'include',
    headers: {
      ...buildHeaders({
        includeJson: Boolean(rest.body),
        includeCsrf: isMutation,
        includeAuth: true,
      }),
      ...customHeaders,
    },
  });

  if (response.status === 401 && localStorage.getItem('accessToken')) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      response = await fetch(url, {
        ...rest,
        credentials: 'include',
        headers: {
          ...buildHeaders({
            includeJson: Boolean(rest.body),
            includeCsrf: isMutation,
            includeAuth: true,
          }),
          Authorization: `Bearer ${refreshed}`,
          ...customHeaders,
        },
      });
    } else {
      localStorage.removeItem('accessToken');
      const retryHeaders = {
        ...buildHeaders({
          includeJson: Boolean(rest.body),
          includeCsrf: isMutation,
          includeAuth: false,
        }),
        ...customHeaders,
      };
      delete retryHeaders.Authorization;
      response = await fetch(url, {
        ...rest,
        credentials: 'include',
        headers: retryHeaders,
      });
    }
  }

  return response;
}

export default function FridgeDashboard() {
  const pageMode = getPageMode(); // 'mine' | 'admin' | 'detail'
  const detailFridgeId = getPageFridgeId();
  const isMinePage = pageMode === 'mine';
  const isDetailPage = pageMode === 'detail';

  const [fridges, setFridges] = useState([]);
  const [fridge, setFridge] = useState(null);
  const [ingredients, setIngredients] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFridgeName, setNewFridgeName] = useState('');

  // Join fridge state
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Edit & delete fridge state
  const [editingFridgeId, setEditingFridgeId] = useState(null);
  const [editName, setEditName] = useState('');
  const [deletingFridge, setDeletingFridge] = useState(false);

  // Add ingredient state (detail page only)
  const [ingredientId, setIngredientId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [expirationDate, setExpirationDate] = useState('');

  const [user, setUser] = useState(null);
  const [viewMode, setViewMode] = useState(isMinePage ? 'mine' : 'admin');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const requestSeqRef = useRef(0);

  async function fetchFridges(mode = viewMode) {
    const effectiveMode = isMinePage ? 'mine' : mode;
    const seq = ++requestSeqRef.current;
    const endpoint =
      effectiveMode === 'admin' ? '/fridge/admin-list/' : '/fridge/my-fridges/';

    const response = await authFetch(`${API_URL}${endpoint}`);
    if (!response.ok) {
      throw new Error(
        effectiveMode === 'admin'
          ? 'Failed to load all fridges.'
          : 'Failed to load your fridges.'
      );
    }

    const data = await response.json();
    if (seq === requestSeqRef.current) {
      setFridges(data);
    }
  }

  async function fetchSingleFridge(id) {
    const response = await authFetch(`${API_URL}/fridge/${id}/`);
    if (!response.ok) {
      throw new Error('Failed to load fridge details.');
    }
    const data = await response.json();
    setFridge(data);
    setEditName(data.name || '');
  }

  async function fetchIngredients() {
    try {
      const response = await authFetch(`${API_URL}${INGREDIENTS_ENDPOINT}`);
      if (response.ok) {
        const data = await response.json();
        setIngredients(Array.isArray(data) ? data : data.results || []);
      }
    } catch (err) {
      console.error('Failed to load ingredients:', err);
    }
  }

  useEffect(() => {
    let active = true;

    async function init() {
      setLoading(true);
      setError('');

      try {
        const meResponse = await authFetch(`${API_URL}/accounts/me/`);
        if (!meResponse.ok) {
          if (active) setError('Please log in to view your fridges.');
          return;
        }

        const meData = await meResponse.json();
        if (!active) return;
        setUser(meData);

        if (isDetailPage) {
          if (!detailFridgeId) {
            setError('Missing fridge ID.');
            return;
          }
          await Promise.all([fetchSingleFridge(detailFridgeId), fetchIngredients()]);
          return;
        }

        if (isMinePage) {
          setViewMode('mine');
          await fetchFridges('mine');
          return;
        }

        if (!meData.is_staff) {
          setError('This page is restricted to administrators only.');
          return;
        }

        setViewMode('admin');
        await fetchFridges('admin');
      } catch (err) {
        if (active) setError(err.message || 'Unable to load fridges.');
      } finally {
        if (active) setLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [isMinePage, isDetailPage, detailFridgeId]);

  function startEditing(item) {
    setError('');
    setStatusMessage('');
    setEditingFridgeId(item.id);
    setEditName(item.name);
  }

  async function handleCopyCode(code) {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setStatusMessage(`Invite code: ${code}`);
    }
  }

  async function handleJoinFridge(e) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmed = inviteCode.trim();
    if (!trimmed) {
      setError('Please enter an invite code.');
      return;
    }

    setJoining(true);
    try {
      const response = await authFetch(`${API_URL}/fridge/join/`, {
        method: 'POST',
        body: JSON.stringify({ invite_code: trimmed }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          Array.isArray(data.invite_code)
            ? data.invite_code.join(' ')
            : data.detail || 'Could not join fridge with that code.'
        );
        return;
      }

      setStatusMessage(data.detail || `Joined "${data.name || 'fridge'}"!`);
      setInviteCode('');
      setShowJoinForm(false);
      await fetchFridges(viewMode);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setJoining(false);
    }
  }

  async function handleSaveFridgeEdit(e, targetId) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmed = editName.trim();
    if (!trimmed) {
      setError('Fridge name cannot be empty.');
      return;
    }

    try {
      const response = await authFetch(`${API_URL}/fridge/${targetId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.detail || 'Could not update fridge.');
        return;
      }

      setStatusMessage('Fridge updated!');
      setEditingFridgeId(null);

      if (isDetailPage) {
        await fetchSingleFridge(targetId);
      } else {
        await fetchFridges(viewMode);
      }
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    }
  }

  async function handleDeleteFridge(targetId) {
    setError('');
    setStatusMessage('');

    const confirmed = window.confirm(
      'Delete this fridge? This will also remove its memberships and stock records.'
    );
    if (!confirmed) return;

    setDeletingFridge(true);
    try {
      const response = await authFetch(`${API_URL}/fridge/${targetId}/`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.detail || 'Could not delete fridge.');
        return;
      }

      window.location.href = user?.is_staff ? '/fridge/dashboard/' : '/fridge/mine/';
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setDeletingFridge(false);
    }
  }

  async function handleAddStock(e) {
    e.preventDefault();
    if (!detailFridgeId) return;

    setError('');
    setStatusMessage('');

    const qty = Number(quantity);
    if (!ingredientId || !qty || qty <= 0) {
      setError('Choose an ingredient and enter a quantity greater than 0.');
      return;
    }

    try {
      const response = await authFetch(`${API_URL}/fridge/${detailFridgeId}/stock/`, {
        method: 'POST',
        body: JSON.stringify({
          ingredient: Number(ingredientId),
          quantity: qty,
          expiration_date: expirationDate || null,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.detail || 'Could not add ingredient to fridge.');
        return;
      }

      setIngredientId('');
      setQuantity('');
      setExpirationDate('');
      setStatusMessage('Ingredient added to fridge!');
      await fetchSingleFridge(detailFridgeId);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    }
  }

  async function handleSwitchMode(nextMode) {
    if (isMinePage || isDetailPage) return;
    setError('');
    setStatusMessage('');
    try {
      await fetchFridges(nextMode);
      setViewMode(nextMode);
    } catch (err) {
      setError(err.message || 'Unable to switch fridge view.');
    }
  }

  async function handleCreateFridge(e) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmed = newFridgeName.trim();
    if (!trimmed) {
      setError('Please enter a fridge name.');
      return;
    }

    try {
      const response = await authFetch(`${API_URL}/fridge/create/`, {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          Array.isArray(data.name)
            ? data.name.join(' ')
            : data.detail || 'Could not create fridge.'
        );
        return;
      }

      setStatusMessage(
        data.invite_code
          ? `Created "${data.name}"! Invite code: ${data.invite_code}`
          : `Created "${data.name}"!`
      );
      setNewFridgeName('');
      setShowCreateForm(false);
      await fetchFridges(viewMode);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    }
  }

  if (loading) {
    return (
      <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
        <p style={{ textAlign: 'center', color: '#6c757d' }}>Loading...</p>
      </div>
    );
  }

  if (!user || (!isMinePage && !isDetailPage && !user.is_staff)) {
    return (
      <div className="main-content" style={{ maxWidth: '600px', margin: '0 auto', padding: '1rem' }}>
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>{!user ? 'Sign In Required' : 'Admin Access Only'}</h2>
          <p style={{ color: '#6c757d' }}>
            {error || 'You do not have permission to view this page.'}
          </p>
          <a
            href={!user ? '/accounts/auth/?mode=login' : '/fridge/mine/'}
            className="btn-primary"
            style={{ display: 'inline-block', textDecoration: 'none' }}
          >
            {!user ? 'Go to Login' : 'Go to My Fridges'}
          </a>
        </div>
      </div>
    );
  }

  // DETAIL VIEW (/fridge/<id>/view/)
  if (isDetailPage && fridge) {
    const stockItems = fridge.stock ?? fridge.ingredients ?? [];
    const isEditing = editingFridgeId === fridge.id;

    return (
      <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
        <div style={{ marginBottom: '1rem' }}>
          <a href={user.is_staff ? '/fridge/dashboard/' : '/fridge/mine/'}>
            ← Back to Fridges
          </a>
        </div>

        <div className="auth-card" style={{ maxWidth: '100%', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ margin: 0 }}>{fridge.name}</h1>
              {fridge.invite_code && (
                <div style={{ marginTop: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: '#6c757d' }}>
                  <span>
                    Invite code: <code style={{ fontWeight: 700, color: '#212529' }}>{fridge.invite_code}</code>
                  </span>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto', padding: '0.2rem 0.6rem', fontSize: '0.8rem' }}
                    onClick={() => handleCopyCode(fridge.invite_code)}
                  >
                    {copiedCode ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '0.4rem 0.9rem' }}
                onClick={() => (isEditing ? setEditingFridgeId(null) : startEditing(fridge))}
              >
                {isEditing ? 'Cancel' : 'Edit Fridge'}
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '0.4rem 0.9rem', background: '#842029' }}
                disabled={deletingFridge}
                onClick={() => handleDeleteFridge(fridge.id)}
              >
                {deletingFridge ? 'Deleting...' : 'Delete Fridge'}
              </button>
            </div>
          </div>

          {isEditing && (
            <form
              onSubmit={(e) => handleSaveFridgeEdit(e, fridge.id)}
              style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}
            >
              <input
                type="text"
                className="form-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 1rem' }}>
                Save
              </button>
            </form>
          )}
        </div>

        {statusMessage && (
          <div className="alert alert-success" role="status" style={{ marginBottom: '1rem' }}>
            {statusMessage}
          </div>
        )}
        {error && (
          <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <div className="auth-card" style={{ maxWidth: '100%', marginBottom: '1.5rem' }}>
          <h3 style={{ marginTop: 0 }}>Add Ingredient</h3>
          <form onSubmit={handleAddStock} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              className="form-input"
              value={ingredientId}
              onChange={(e) => setIngredientId(e.target.value)}
              style={{ flex: '2 1 180px' }}
              required
            >
              <option value="">Select ingredient...</option>
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="1"
              step="any"
              className="form-input"
              placeholder="Qty"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              style={{ flex: '1 1 80px' }}
              required
            />

            <input
              type="date"
              className="form-input"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
              style={{ flex: '1 1 140px' }}
            />

            <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 1rem' }}>
              Add
            </button>
          </form>
        </div>

        <div className="auth-card" style={{ maxWidth: '100%' }}>
          <h3 style={{ marginTop: 0 }}>Stock</h3>
          {stockItems.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                  <th style={{ padding: '0.4rem 0' }}>Ingredient</th>
                  <th style={{ padding: '0.4rem 0' }}>Owner</th>
                  <th style={{ padding: '0.4rem 0' }}>Qty</th>
                  <th style={{ padding: '0.4rem 0' }}>Status</th>
                  <th style={{ padding: '0.4rem 0' }}>Expires</th>
                </tr>
              </thead>
              <tbody>
                {stockItems.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f1f3f5' }}>
                    <td style={{ padding: '0.45rem 0' }}>{item.ingredient_name}</td>
                    <td style={{ padding: '0.45rem 0' }}>{item.user_username}</td>
                    <td style={{ padding: '0.45rem 0' }}>{item.quantity}</td>
                    <td style={{ padding: '0.45rem 0' }}>
                      <StockLevelIcon quantity={item.quantity} />
                    </td>
                    <td style={{ padding: '0.45rem 0' }}>{item.expiration_date || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ color: '#6c757d', margin: 0 }}>This fridge has no stock items yet.</p>
          )}
        </div>
      </div>
    );
  }

  // LIST VIEW (/fridge/mine/ or /fridge/dashboard/)
  const showAdminControls = !isMinePage && user.is_staff;

  return (
    <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
      <div
        className="header-block"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>
            {isMinePage || viewMode === 'mine' ? 'My Fridges' : 'Fridge Management (All Fridges)'}
          </h1>
          <p style={{ margin: 0 }}>
            {isMinePage || viewMode === 'mine'
              ? 'Fridges where you have a membership'
              : 'Inspect and create fridges'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', padding: '0.45rem 0.9rem' }}
            onClick={() => {
              setError('');
              setStatusMessage('');
              setShowJoinForm(false);
              setShowCreateForm((prev) => !prev);
            }}
          >
            {showCreateForm ? 'Cancel' : '+ Add Fridge'}
          </button>

          <button
            type="button"
            className="btn-primary"
            style={{ width: 'auto', padding: '0.45rem 0.9rem', opacity: 0.9 }}
            onClick={() => {
              setError('');
              setStatusMessage('');
              setShowCreateForm(false);
              setShowJoinForm((prev) => !prev);
            }}
          >
            {showJoinForm ? 'Cancel' : 'Join Fridge'}
          </button>

          {showAdminControls && (
            <>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '0.45rem 0.9rem', opacity: viewMode === 'mine' ? 1 : 0.7 }}
                onClick={() => handleSwitchMode('mine')}
              >
                My Fridges
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto', padding: '0.45rem 0.9rem', opacity: viewMode === 'admin' ? 1 : 0.7 }}
                onClick={() => handleSwitchMode('admin')}
              >
                All Fridges
              </button>
            </>
          )}
        </div>
      </div>

      {showCreateForm && (
        <div className="auth-card" style={{ marginBottom: '1.5rem', maxWidth: '100%' }}>
          <h3 style={{ marginTop: 0 }}>Create a Fridge</h3>
          <form onSubmit={handleCreateFridge} style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Main Kitchen Fridge"
              value={newFridgeName}
              onChange={(e) => setNewFridgeName(e.target.value)}
              style={{ flex: 1 }}
              required
            />
            <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 1.25rem' }}>
              Create
            </button>
          </form>
        </div>
      )}

      {showJoinForm && (
        <div className="auth-card" style={{ marginBottom: '1.5rem', maxWidth: '100%' }}>
          <h3 style={{ marginTop: 0 }}>Join a Fridge</h3>
          <form onSubmit={handleJoinFridge} style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Enter invite code (e.g. 8K4P92)"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              style={{ flex: 1 }}
              required
            />
            <button
              type="submit"
              className="btn-primary"
              style={{ width: 'auto', padding: '0 1.25rem' }}
              disabled={joining}
            >
              {joining ? 'Joining...' : 'Join'}
            </button>
          </form>
        </div>
      )}

      {statusMessage && (
        <div className="alert alert-success" role="status" style={{ marginBottom: '1rem' }}>
          {statusMessage}
        </div>
      )}
      {error && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {!error && fridges.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#6c757d' }}>
          {viewMode === 'admin' ? 'No fridges found yet.' : 'You are not a member of any fridge yet.'}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {fridges.map((item) => {
            const isEditing = editingFridgeId === item.id;
            return (
              <div key={item.id} className="auth-card" style={{ maxWidth: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ margin: 0 }}>{item.name}</h2>
                    <div style={{ marginTop: '0.35rem', fontSize: '0.9rem', color: '#6c757d' }}>
                      ID: #{item.id}
                      {item.invite_code && (
                        <>
                          {' '}· Code: <code>{item.invite_code}</code>
                        </>
                      )}
                      {item.owners?.length > 0 && (
                        <> · Owners: {item.owners.map((o) => (typeof o === 'object' ? o.username : `#${o}`)).join(', ')}</>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <a
                      href={`/fridge/${item.id}/view/`}
                      className="btn-primary"
                      style={{ width: 'auto', padding: '0.45rem 0.9rem', textDecoration: 'none' }}
                    >
                      View Fridge
                    </a>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: 'auto', padding: '0.45rem 0.9rem', opacity: 0.85 }}
                      onClick={() => (isEditing ? setEditingFridgeId(null) : startEditing(item))}
                    >
                      {isEditing ? 'Cancel' : 'Edit Fridge'}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => handleSaveFridgeEdit(e, item.id)}
                    style={{ display: 'flex', gap: '0.5rem', marginTop: '0.9rem' }}
                  >
                    <input
                      type="text"
                      className="form-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 1rem' }}>
                      Save
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}