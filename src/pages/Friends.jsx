// src/components/Friends.jsx
import '../../public/css/friends.css';
import api from '../api';
import { useState, useEffect, useRef } from 'react';
import { initSocket, subscribe, unsubscribe } from '../socket';
import { useNavigate } from 'react-router-dom';

export default function Friends() {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('users'); // 'users' or 'groups'
  const [results, setResults] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorSearch, setErrorSearch] = useState(null);
  const [addingIds, setAddingIds] = useState(new Set());
  const onlineSetRef = useRef(new Set());
  const [, forceRerender] = useState(0);
  const navigate = useNavigate();

  const debug = (...args) => console.log('[Friends]', ...args);

  useEffect(() => {
    debug('mounting Friends component');
    fetchFriends();

    // socket init + subscriptions (keeps same behavior)
    const token = localStorage.getItem('token');
    if (!token) {
      debug('no token found, skipping socket init');
    } else {
      const s = initSocket(token);
      debug('socket instance', !!s && s.id ? s.id : s);

      const handleOnlineFriends = (onlineIds) => {
        try {
          onlineSetRef.current = new Set((onlineIds || []).map(id => String(id)));
          forceRerender(n => n + 1);
        } catch (e) { console.error(e); }
      };
      const handleFriendOnline = (payload) => {
        const userId = payload && (payload.userId || payload._id || payload.id);
        if (userId) {
          onlineSetRef.current.add(String(userId));
          forceRerender(n => n + 1);
        }
      };
      const handleFriendOffline = (payload) => {
        const userId = payload && (payload.userId || payload._id || payload.id);
        if (userId) {
          onlineSetRef.current.delete(String(userId));
          forceRerender(n => n + 1);
        }
      };

      const handleFriendRemoved = (payload) => {
        try {
          const removedId = payload && (payload.userId || payload._id || payload.id);
          if (!removedId) return;
          setFriends(prev => prev.filter(f => String(f._id) !== String(removedId)));
          setResults(prev => prev.map(u => (String(u._id) === String(removedId) ? { ...u, added: false } : u)));
        } catch (e) { console.error(e); }
      };

      if (typeof subscribe === 'function') {
        subscribe('online-friends', handleOnlineFriends);
        subscribe('friend-online', handleFriendOnline);
        subscribe('friend-offline', handleFriendOffline);
        subscribe('friend-removed', handleFriendRemoved);
      } else {
        console.warn('[Friends] subscribe not found');
      }

      return () => {
        debug('cleanup Friends subscriptions');
        if (typeof unsubscribe === 'function') {
          unsubscribe('online-friends', handleOnlineFriends);
          unsubscribe('friend-online', handleFriendOnline);
          unsubscribe('friend-offline', handleFriendOffline);
          unsubscribe('friend-removed', handleFriendRemoved);
        }
      };
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isOnline = (userId) => onlineSetRef.current.has(String(userId));

  async function fetchFriends() {
    setLoadingFriends(true);
    try {
      const res = await api.get('/home/friends/list');
      setFriends(res.data || []);
    } catch (err) {
      console.error('load friends error', err);
    } finally {
      setLoadingFriends(false);
    }
  }

  // SEARCH - exactly: only when Enter pressed OR search icon clicked
  async function fetchSearch(q) {
    const trimmed = (q || '').trim();
    // clear previous errors
    setErrorSearch(null);

    if (!trimmed) {
      setResults([]);
      setLoadingSearch(false);
      return;
    }

    setLoadingSearch(true);
    try {
      // send param 'q' (server accepts q or query)
      const res = await api.get('/home/friends/search', { params: { q: trimmed } });
      // server should return array of users with shape: [{ _id, username, displayName, avatar, added }]
      setResults(res.data || []);
    } catch (err) {
      console.error('search error', err);
      setErrorSearch('Search failed');
      setResults([]);
    } finally {
      setLoadingSearch(false);
    }
  }

  // handlers for Enter and icon
  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      fetchSearch(query);
    }
  }
  function handleClickSearch() {
    fetchSearch(query);
  }

  async function handleAddFriend(userId) {
    if (addingIds.has(userId)) return;
    setAddingIds(prev => new Set(prev).add(userId));
    try {
      await api.post('/home/friends/add', { friendId: userId });
      setResults(prev => prev.map(u => (String(u._id) === String(userId) ? { ...u, added: true } : u)));
      // optionally refresh friends list
      await fetchFriends();
    } catch (err) {
      console.error(err);
      alert('Không thể thêm bạn. Thử lại.');
    } finally {
      setAddingIds(prev => { const s = new Set(prev); s.delete(userId); return s; });
    }
  }

  async function deleteFriend(friendId) {
    try {
      const res = await api.post('/home/friends/remove', { friendId });
      if (res.status === 200) {
        setFriends(prev => prev.filter(f => String(f._id) !== String(friendId)));
        setResults(prev => prev.map(u => (String(u._id) === String(friendId) ? { ...u, added: false } : u)));
        alert('Đã xóa bạn bè.');
      } else {
        alert('Xóa không thành công.');
      }
    } catch (err) {
      console.error('deleteFriend error', err);
      alert('Xóa không thành công. Thử lại.');
    }
  }

  function handleDeleteClick(friendId, friendName) {
    const ok = window.confirm(`Bạn có chắc chắn muốn xóa ${friendName || 'người này'} khỏi danh sách bạn bè không?`);
    if (!ok) return;
    deleteFriend(friendId);
  }

  async function handleChatUser(friend) {
    try {
      debug('start chat with', friend);
      const res = await api.post('/home/chat/conversations', { participantId: friend._id || friend.id });
      const conv = res.data;
      debug('conversation created/got', conv && conv._id);
      try {
        navigate(`/home/chat?c=${conv._id}`);
      } catch (navErr) {
        console.warn('navigate failed, fallback to window.location', navErr);
        window.location.href = `/home/chat?c=${conv._id}`;
      }
    } catch (err) {
      console.error('start chat error', err);
      alert('Không thể mở chat. Kiểm tra console/network.');
    }
  }

  return (
    <div className="friends-container">
      <div className="search-users-list">
        <div className="search-bar">
          <input
            type="text"
            placeholder="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown} // tìm chỉ khi Enter
          />
          <button
            className="search-icon-btn"
            onClick={handleClickSearch} // tìm khi click icon
            aria-label="Search"
            type="button"
          >
            <i className="fas fa-search" aria-hidden="true" />
          </button>
        </div>

        <div className="users-groups">
          <button className={mode === 'users' ? 'active' : ''} onClick={() => setMode('users')}>User</button>
          <button className={mode === 'groups' ? 'active' : ''} onClick={() => setMode('groups')}>Group</button>
        </div>

        <div className="search-results">
          {loadingSearch && <p>Loading...</p>}
          {errorSearch && <p className="error">{errorSearch}</p>}
          {!loadingSearch && !errorSearch && results.length === 0 && query.trim() !== '' && (
            <p>No Results</p>
          )}

          {mode === 'users' && results.map(user => (
            <div className="users-in-search" key={user._id}>
              <p className="users-in-search-name">{user.displayName || user.username}</p>
              {user.added ? (
                <button className="users-in-search-added" disabled>Added</button>
              ) : (
                <button
                  className="users-in-search-add-friend"
                  onClick={() => handleAddFriend(user._id)}
                  disabled={addingIds.has(user._id)}
                  type="button"
                >
                  {addingIds.has(user._id) ? 'Adding...' : 'Add'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="my-friends-list-container">
        <div className="my-friends-list">
          {loadingFriends ? (
            <p>Loading friends...</p>
          ) : friends.length === 0 ? (
            <p>No friends yet</p>
          ) : (
            friends.map(f => (
              <div key={f._id} className="my-friends-list-name">
                <span>{f.displayName || f.username}</span>
                <span className={`presence-dot ${isOnline(f._id) ? 'online' : 'offline'}`} title={isOnline(f._id) ? 'Online' : 'Offline'} />
                <div className="dropdown custom-dropdown">
                  <button
                    type="button"
                    className="btn custom-button "
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    ⋮
                  </button>
                  <ul className="dropdown-menu">
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => handleChatUser(f)}>Chat</button>
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => {/* profile */}}>Profile</button>
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => handleDeleteClick(f._id, f.displayName || f.username)}>Delete</button>
                    </li>
                  </ul>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
