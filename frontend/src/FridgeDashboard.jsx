import { useEffect, useRef, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '';

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : '';
}

function getPageMode() {
  const root =
    document.getElementById('root') || document.getElementById('fridge-root');
  return root?.dataset?.mode === 'mine' ? 'mine' : 'admin';
}

function buildHeaders({ includeJson = false, includeCsrf = false, includeAuth = true } = {}) {
  const headers = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (includeCsrf) {
    const csrfToken = getCookie('csrftoken');
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
    }
  }
  if (includeAuth) {
    const token = localStorage.getItem('accessToken');
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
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

  // If a stale/expired JWT caused 401, clear it once and retry with session cookie only
  if (response.status === 401 && localStorage.getItem('accessToken')) {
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

  return response;
}

export default function FridgeDashboard() {
  const pageMode = getPageMode(); // 'mine' (/fridge/mine/) | 'admin' (/fridge/dashboard/)
  const isMinePage = pageMode === 'mine';

  const [fridges, setFridges] = useState([]);
  const [newFridgeName, setNewFridgeName] = useState('');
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

  useEffect(() => {
    let active = true;

    async function initDashboard() {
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
        if (active) setError(err.message || 'Unable to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }

    initDashboard();
    return () => {
      active = false;
    };
  }, [isMinePage]);

  async function handleSwitchMode(nextMode) {
    if (isMinePage) return;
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

    if (isMinePage || !user?.is_staff) {
      setError('Admin access required to create a fridge.');
      return;
    }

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

      const data = await response.json();
      if (!response.ok) {
        setError(
          Array.isArray(data.name)
            ? data.name.join(' ')
            : data.detail || 'Could not create fridge.'
        );
        return;
      }

      setStatusMessage(`Created "${data.name}"!`);
      setNewFridgeName('');
      await fetchFridges(viewMode);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    }
  }

  if (loading) {
    return (
      <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
        <p style={{ textAlign: 'center', color: '#6c757d' }}>Loading fridges...</p>
      </div>
    );
  }

  if (!user || (!isMinePage && !user.is_staff)) {
    return (
      <div className="main-content" style={{ maxWidth: '600px', margin: '0 auto', padding: '1rem' }}>
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>
            {!user ? 'Sign In Required' : 'Admin Access Only'}
          </h2>
          <p style={{ color: '#6c757d' }}>
            {error ||
              (!user
                ? 'Please log in to view the fridges you belong to.'
                : 'You do not have permission to view this page.')}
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
            {isMinePage
              ? 'My Fridges'
              : viewMode === 'admin'
                ? 'Fridge Management (All Fridges)'
                : 'My Fridges'}
          </h1>
          <p style={{ margin: 0 }}>
            {isMinePage
              ? 'Fridges where you have a membership'
              : viewMode === 'admin'
                ? 'Inspect stock across all fridges or create a new one'
                : 'Fridges where you have a membership'}
          </p>
        </div>

        {showAdminControls && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn-primary"
              style={{
                width: 'auto',
                padding: '0.45rem 0.9rem',
                opacity: viewMode === 'mine' ? 1 : 0.7,
              }}
              onClick={() => handleSwitchMode('mine')}
            >
              My Fridges
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{
                width: 'auto',
                padding: '0.45rem 0.9rem',
                opacity: viewMode === 'admin' ? 1 : 0.7,
              }}
              onClick={() => handleSwitchMode('admin')}
            >
              All Fridges
            </button>
          </div>
        )}
      </div>

      {showAdminControls && (
        <div className="auth-card" style={{ marginBottom: '2rem', maxWidth: '100%' }}>
          <h3 style={{ marginTop: 0 }}>Create a Fridge</h3>
          <form onSubmit={handleCreateFridge} style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Main Kitchen Fridge"
              value={newFridgeName}
              onChange={(e) => setNewFridgeName(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 1.25rem' }}>
              Create
            </button>
          </form>
          {statusMessage && (
            <div className="alert alert-success" style={{ marginTop: '0.75rem' }}>
              {statusMessage}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {!error && fridges.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#6c757d' }}>
          {viewMode === 'admin'
            ? 'No fridges found yet.'
            : 'You are not a member of any fridge yet.'}
        </p>
      ) : fridges.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {fridges.map((fridge) => {
            const stockItems = fridge.stock ?? fridge.ingredients ?? [];
            return (
              <div key={fridge.id} className="auth-card" style={{ maxWidth: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.75rem',
                  }}
                >
                  <h2 style={{ margin: 0 }}>{fridge.name}</h2>
                  <span style={{ fontSize: '0.85rem', color: '#6c757d' }}>ID: #{fridge.id}</span>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <strong>Owners: </strong>
                  {fridge.owners && fridge.owners.length > 0 ? (
                    fridge.owners.map((owner) => (
                      <span
                        key={typeof owner === 'object' ? owner.id : owner}
                        style={{
                          display: 'inline-block',
                          background: '#f1f3f5',
                          padding: '0.15rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.85rem',
                          marginRight: '0.4rem',
                        }}
                      >
                        {typeof owner === 'object' ? owner.username : `User #${owner}`}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: '#6c757d' }}>None</span>
                  )}
                </div>

                {stockItems.length > 0 ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                        <th style={{ padding: '0.4rem 0' }}>Ingredient</th>
                        <th style={{ padding: '0.4rem 0' }}>Owner</th>
                        <th style={{ padding: '0.4rem 0' }}>Qty</th>
                        <th style={{ padding: '0.4rem 0' }}>Expires</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockItems.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid #f1f3f5' }}>
                          <td style={{ padding: '0.45rem 0' }}>{item.ingredient_name}</td>
                          <td style={{ padding: '0.45rem 0' }}>{item.user_username}</td>
                          <td style={{ padding: '0.45rem 0' }}>{item.quantity}</td>
                          <td style={{ padding: '0.45rem 0' }}>{item.expiration_date || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ color: '#6c757d', margin: 0, fontSize: '0.9rem' }}>
                    This fridge has no stock items yet.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}