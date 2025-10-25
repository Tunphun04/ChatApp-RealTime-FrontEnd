// src/pages/Chat.jsx
import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../api'; // your axios instance
import '../../public/css/chat.css';
import ChatBox from '../components/chat/chatbox';
import { initSocket, subscribe, unsubscribe } from '../socket';

function useQuery() {
  return new URLSearchParams(useLocation().search);
}

export default function Chat({ users = [] /* optional: list of friends */ }) {
  const [currentUser, setCurrentUser] = useState(null); // other participant object
  const [conversations, setConversations] = useState([]); // list of conversations
  const [messagesCache, setMessagesCache] = useState({}); // { convId: [messages] }
  const [loadingConvs, setLoadingConvs] = useState(false);

  const navigate = useNavigate();
  const query = useQuery();
  const toOpenConvId = query.get('c');

  // refs to avoid stale closures in socket handlers
  const conversationsRef = useRef(conversations);
  const messagesCacheRef = useRef(messagesCache);
  const currentConvIdRef = useRef(null);

  // keep refs in sync
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  useEffect(() => { messagesCacheRef.current = messagesCache; }, [messagesCache]);
  useEffect(() => { currentConvIdRef.current = (conversations.find(c => c.other && currentUser && String(c.other._id) === String(currentUser._id))?._id) || toOpenConvId || null; }, [conversations, currentUser, toOpenConvId]);

  useEffect(() => {
    loadConversations();
    // init socket for realtime messages
    const token = localStorage.getItem('token');
    if (!token) return; // no socket if not logged in
    try {
      const s = initSocket(token);
      // subscribe to new-message
      const handleNewMessage = (payload) => {
        try {
          // expected payload: { conversationId, message: { _id, sender, text, createdAt } }
          const { conversationId, message } = payload || {};
          if (!conversationId || !message) return;

         const newMsg = {
          _id: message._id,
          text: message.text,
          // support both cases: message.sender could be id or user object
          senderId: message.sender && message.sender._id ? String(message.sender._id) : String(message.sender),
          timestamp: new Date(message.createdAt || message.createdAt || Date.now()),
          type: message.type || 'text',
          attachments: message.attachments || []
        };

          // update messagesCache
          setMessagesCache(prev => {
            const prevArr = prev[conversationId] ? [...prev[conversationId]] : [];
            prevArr.push(newMsg);
            const next = { ...prev, [conversationId]: prevArr };
            messagesCacheRef.current = next;
            return next;
          });

          // update conversations list (lastMessage & moved to top)
          setConversations(prev => {
            // if conv exists, update lastMessage & updatedAt and move it to top
            const idx = prev.findIndex(c => String(c._id) === String(conversationId));
            if (idx !== -1) {
              const lastText = message.text || (message.attachments?.[0]?.filename || 'Media');
              const updated = { ...prev[idx], lastMessage: { text: lastText, sender: message.sender, createdAt: message.createdAt }, updatedAt: new Date(message.createdAt) };
              const next = [updated, ...prev.filter((_, i) => i !== idx)];
              conversationsRef.current = next;
              return next;
            }
            // if conv not present (maybe new), create a minimal conv entry and prepend
            const otherParticipant = (message.sender && String(message.sender) !== String(getMyId())) ? { _id: message.sender } : null;
            const newConv = {
              _id: conversationId,
              participants: otherParticipant ? [ { _id: getMyId() }, otherParticipant ] : [],
              other: otherParticipant,
              lastMessage: { text: message.text, sender: message.sender, createdAt: message.createdAt },
              updatedAt: new Date(message.createdAt)
            };
            const next = [newConv, ...prev];
            conversationsRef.current = next;
            return next;
          });

          // if currently viewing this conversation: ensure UI scroll (ChatBox listens to messages prop)
          // if not open, you may want to show unread badge (not implemented here)
        } catch (err) {
          console.error('handleNewMessage error', err);
        }
      };

      if (typeof subscribe === 'function') {
        subscribe('new-message', handleNewMessage);
      } else if (s && typeof s.on === 'function') {
        s.on('new-message', handleNewMessage);
      }

      // cleanup on unmount
      return () => {
        if (typeof unsubscribe === 'function') {
          unsubscribe('new-message', handleNewMessage);
        } else if (s && typeof s.off === 'function') {
          s.off('new-message', handleNewMessage);
        }
      };
    } catch (e) {
      console.error('socket init error in Chat page', e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once on mount

  // open conversation if ?c=... changed or conversations loaded
  useEffect(() => {
    if (toOpenConvId) {
      openConversationById(toOpenConvId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toOpenConvId, conversations]);

  async function loadConversations() {
    setLoadingConvs(true);
    try {
      const res = await api.get('/home/chat/conversations');
      // API should return mapped list with other participant as `other`
      setConversations(res.data || []);
    } catch (err) {
      console.error('loadConversations error', err);
    } finally {
      setLoadingConvs(false);
    }
  }

  // called when clicking "Chat" in friend dropdown or selecting from left list
  async function handleStartChatWithUser(user) {
    try {
      const res = await api.post('/home/chat/conversations', { participantId: user._id || user.id });
      const conv = res.data;
      setConversations(prev => {
        const exists = prev.some(c => String(c._id) === String(conv._id));
        if (exists) return prev;
        const mapped = {
          _id: conv._id,
          participants: conv.participants,
          other: conv.participants.find(p => String(p._id) !== String(getMyId())) || null,
          lastMessage: conv.lastMessage
        };
        return [mapped, ...prev];
      });

      // navigate & open
      navigate(`/home/chat?c=${conv._id}`);
    } catch (err) {
      console.error('startChat error', err);
    }
  }

  // open by conversation id (load messages if needed & set currentUser)
 async function openConversationById(convId) {
  try {
    if (!convId) return;
    // load messages if not cached
    if (!messagesCacheRef.current[convId]) {
      const res = await api.get(`/home/chat/messages/${convId}`);
      const data = (res.data || []).map(m => {
      let senderId;
      if (m.sender && m.sender._id) senderId = String(m.sender._id);
      else if (m.senderId) senderId = String(m.senderId);
      else if (m.sender !== null && m.sender !== undefined) senderId = String(m.sender);
      else senderId = getMyId();

      return {
        _id: m._id,
        text: m.text,
        senderId,
        timestamp: new Date(m.createdAt || m.timestamp || Date.now()),
        type: m.type || 'text',
        attachments: m.attachments || []
      };
    });
    setMessagesCache(prev => ({ ...prev, [convId]: data }));
    }
      // set currentUser = other participant
      const conv = conversationsRef.current.find(c => String(c._id) === String(convId));
      if (conv && conv.other) {
        setCurrentUser(conv.other);
      } else if (conv && conv.participants && conv.participants.length === 2) {
        const other = conv.participants.find(p => String(p._id) !== String(getMyId()));
        setCurrentUser(other || null);
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      console.error('openConversationById error', err);
    }
  }

  // helper: return my user id from localStorage.me or token decode (simple)
 function getMyId() {
  try {
    // Try 1: localStorage 'me'
    const me = localStorage.getItem('me');
    if (me) {
      try {
        const parsed = JSON.parse(me);
        const id = parsed._id || parsed.id || parsed.userId || parsed.user_id;
        if (id) return String(id);
      } catch (e) {}
    }

    // Try 2: localStorage 'user'
    const user = localStorage.getItem('user');
    if (user) {
      try {
        const parsed = JSON.parse(user);
        const id = parsed._id || parsed.id || parsed.userId || parsed.user_id;
        if (id) return String(id);
      } catch (e) {}
    }

    // Try 3: Decode JWT token
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const id = payload._id || payload.id || payload.userId || payload.user_id || payload.sub;
        if (id) return String(id);
      } catch (e) {}
    }

    // Try 4: Direct userId
    const userIdDirect = localStorage.getItem('userId') || localStorage.getItem('user_id');
    if (userIdDirect) return String(userIdDirect);

  } catch (e) {}
  return null;
}

  // add local message (for outgoing text/files, since socket doesn't emit to self)
  const addLocalMessage = useCallback((newMsg, convId) => {
    if (!convId) return;

    setMessagesCache(prev => {
      const arr = prev[convId] ? [...prev[convId], newMsg] : [newMsg];
      const next = { ...prev, [convId]: arr };
      messagesCacheRef.current = next;
      return next;
    });

    setConversations(prev => {
      const idx = prev.findIndex(c => String(c._id) === String(convId));
      if (idx !== -1) {
        const lastText = newMsg.text || (newMsg.attachments?.[0]?.filename || 'Media');
        const updated = {
          ...prev[idx],
          lastMessage: { text: lastText, sender: newMsg.senderId, createdAt: newMsg.timestamp },
          updatedAt: new Date()
        };
        const next = [...prev];
        next.splice(idx, 1);
        next.unshift(updated);
        conversationsRef.current = next;
        return next;
      }
      return prev;
    });
  }, []);

  // send message handler from ChatBox (text only)
  async function handleSendMessage(text) {
    if (!currentUser || !text.trim()) return;
    try {
      // determine conversation id: find conversation with this user
      const conv = conversations.find(c => c.other && String(c.other._id) === String(currentUser._id));
      let convId = conv?._id;
      if (!convId) {
        const res = await api.post('/home/chat/conversations', { participantId: currentUser._id });
        convId = res.data._id;
        await loadConversations();
      }

      const resMsg = await api.post('/home/chat/messages', { conversationId: convId, text });
      const newMsg = {
        _id: resMsg.data._id,
        text: resMsg.data.text,
        // response might return sender as id or object
        senderId: resMsg.data.sender && resMsg.data.sender._id ? String(resMsg.data.sender._id) : (resMsg.data.senderId ? String(resMsg.data.senderId) : String(getMyId())),
        timestamp: new Date(resMsg.data.timestamp || resMsg.data.createdAt || Date.now()),
        type: resMsg.data.type || 'text',
        attachments: resMsg.data.attachments || []
      };

      addLocalMessage(newMsg, convId);
    } catch (err) {
      console.error('handleSendMessage error', err);
    }
  }

  // compute current conversation messages
  const currentConv = conversations.find(c => c.other && currentUser && String(c.other._id) === String(currentUser._id));
  const currentConvId = currentConv?._id || toOpenConvId;
  const currentMessages = currentConvId ? messagesCache[currentConvId] || [] : [];

  return (
    <div className="chat-container" >
      <div className="friend-list" >
        <div className='mailbox-group'>
          <span className='mailbox'>MailBox</span>
          <span className='group'>Group</span>
        </div>

        <div className='list-user'>
          {loadingConvs && <div>Loading...</div>}
          {!loadingConvs && conversations.map(c => (
            <div key={c._id} className={`user-in-chat ${String(currentConvId) === String(c._id) ? 'active' : ''}`} onClick={() => { navigate(`/home/chat?c=${c._id}`); openConversationById(c._id); }}>
              <div className='user-in-chat-info'>
                <i class="fa-solid fa-user-tie"></i>
                <div>{c.other ? (c.other.displayName || c.other.username) : 'Unknown'}</div>
              </div>
              
              <div className='last-message'>{c.lastMessage ? c.lastMessage.text : ''}</div>
            </div>
          ))}
          {users.map(u => (
            <div key={u._id || u.id} className={`user-in-chat ${currentUser && String(currentUser._id) === String(u._id || u.id) ? 'active' : ''}`} onClick={() => handleStartChatWithUser(u)}>
              {u.displayName || u.name || u.username}
            </div>
          ))}
        </div>
      </div>

      <ChatBox
      currentUser={currentUser}
      messages={currentMessages}
      conversationId={currentConvId}   // <-- thêm prop mới
      onSendMessage={handleSendMessage}
      onAddMessage={addLocalMessage}
    />

      <div className='profile-in-chat' >
        <div className='user-name'>{currentUser?.displayName || currentUser?.name}</div>
      </div>
    </div>
  );
}