import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;

export default function FridgeDashboard() {
  const [fridges, setFridges] = useState([]);
  const [newFridgeName, setNewFridgeName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const token = localStorage.getItem('accessToken');

  async function fetchFridges(authToken) {
    const response = await fetch(`${API_URL}/fridge/admin-list/`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to load fridges.');
    }

    const data = await response.json();
    setFridges(data);
  }

  useEffect(() => {
    async function initAdminDashboard() {
      if (!token) {
        setError('Admin access only. Please log in with an admin account.');
        setLoading(false);
        return;
      }

      try {
        const meResponse = await fetch(`${API_URL}/accounts/me/`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!meResponse.ok) {
          setError('Session expired or invalid. Please log in as an admin.');
          setLoading(false);
          return;
        }

        const meData = await meResponse.json();
        if (!meData.is_staff) {
          setError('This page is restricted to administrators only.');
          setLoading(false);
          return;
        }

        setIsAdmin(true);
        await fetchFridges(token);
      } catch (err) {
        setError(err.message || 'Unable to verify admin access.');
      } finally {
        setLoading(false);
      }
    }

    initAdminDashboard();
  }, [token]);

  async function handleCreateFridge(e) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    if (!isAdmin) {
      setError('Admin access required.');
      return;
    }

    if (!newFridgeName.trim()) {
      setError('Please enter a fridge name.');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/fridge/create/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newFridgeName.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.name ? data.name.join(' ') : data.detail || 'Could not create fridge.'
        );
        return;
      }

      setStatusMessage(`Created "${data.name}"!`);
      setNewFridgeName('');
      await fetchFridges(token);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    }
  }

  if (loading) {
    return (
      <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
        <p style={{ textAlign: 'center', color: '#6c757d' }}>Checking admin permissions...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="main-content" style={{ maxWidth: '600px', margin: '0 auto', padding: '1rem' }}>
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Admin Access Only</h2>
          <p style={{ color: '#6c757d' }}>
            {error || 'You do not have permission to view this page.'}
          </p>
          <a href="/accounts/auth/?mode=login" className="btn-primary" style={{ display: 'inline-block', textDecoration: 'none' }}>
            Go to Login
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
      <div className="header-block">
        <h1>Fridge Management (Admin)</h1>
        <p>Create a new fridge or inspect stock across all fridges</p>
      </div>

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

      {error && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {fridges.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#6c757d' }}>No fridges found yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {fridges.map((fridge) => (
            <div key={fridge.id} className="auth-card" style={{ maxWidth: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h2 style={{ margin: 0 }}>{fridge.name}</h2>
                <span style={{ fontSize: '0.85rem', color: '#6c757d' }}>ID: #{fridge.id}</span>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <strong>Owners: </strong>
                {fridge.owners && fridge.owners.length > 0 ? (
                  fridge.owners.map((owner) => (
                    <span
                      key={owner.id}
                      style={{
                        display: 'inline-block',
                        background: '#f1f3f5',
                        padding: '0.15rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.85rem',
                        marginRight: '0.4rem',
                      }}
                    >
                      {owner.username}
                    </span>
                  ))
                ) : (
                  <span style={{ color: '#6c757d' }}>None</span>
                )}
              </div>

              {fridge.stock && fridge.stock.length > 0 ? (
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
                    {fridge.stock.map((item) => (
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
          ))}
        </div>
      )}
    </div>
  );
}