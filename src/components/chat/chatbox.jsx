// src/components/chat/ChatBox.jsx (Production Clean - No Debug Logs)
import { useEffect, useRef, useState } from 'react';
import api from '../../api';

export default function ChatBox({ currentUser, messages = [], onSendMessage, onAddMessage, conversationId }) {
  const [inputValue, setInputValue] = useState('');
  const [sendingFiles, setSendingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function getMyId() {
    try {
      const me = localStorage.getItem('me');
      if (me) {
        try {
          const parsed = JSON.parse(me);
          const id = parsed._id || parsed.id || parsed.userId || parsed.user_id;
          if (id) return String(id);
        } catch (e) {}
      }
      const user = localStorage.getItem('user');
      if (user) {
        try {
          const parsed = JSON.parse(user);
          const id = parsed._id || parsed.id || parsed.userId || parsed.user_id;
          if (id) return String(id);
        } catch (e) {}
      }
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const id = payload._id || payload.id || payload.userId || payload.user_id || payload.sub;
          if (id) return String(id);
        } catch (e) {}
      }
      const userIdDirect = localStorage.getItem('userId') || localStorage.getItem('user_id');
      if (userIdDirect) return String(userIdDirect);
    } catch (e) {}
    return null;
  }

  function getUserId(user) {
    if (!user) return null;
    return user._id || user.id || user.userId || user.user_id || null;
  }

  async function sendMultipart(filesList = [], text = '') {
    if ((!currentUser && !conversationId) || sendingFiles) return;
    setSendingFiles(true);
    setUploadProgress(0);

    try {
      const form = new FormData();
      if (text) form.append('text', text);

      if (conversationId) {
        form.append('conversationId', conversationId);
      } else {
        const rid = getUserId(currentUser);
        if (rid) form.append('receiverId', rid);
      }

      filesList.forEach(f => form.append('files', f, f.name));

      const res = await api.post('/home/chat/messages', form, {
        onUploadProgress: (evt) => {
          if (evt.total) {
            const p = Math.round((evt.loaded * 100) / evt.total);
            setUploadProgress(p);
          }
        }
      });

      if (res.data && typeof onAddMessage === 'function') {
        const newMsg = {
          _id: res.data._id,
          text: res.data.text || '',
          senderId: res.data.senderId || res.data.sender || getMyId(),
          timestamp: new Date(res.data.timestamp || res.data.createdAt || Date.now()),
          type: res.data.type || 'text',
          attachments: res.data.attachments || []
        };
        onAddMessage(newMsg, conversationId);
      }

      setInputValue('');
    } catch (err) {
      console.error('Upload error:', err);
      if (err.response) {
        const serverMsg = err.response.data?.message || JSON.stringify(err.response.data);
        alert(`Gửi file thất bại: ${serverMsg}`);
      } else {
        alert('Gửi file thất bại: ' + (err.message || 'unknown'));
      }
    } finally {
      setSendingFiles(false);
      setUploadProgress(0);
    }
  }

  function renderMessageContent(msg) {
    const BASE_URL = api.defaults.baseURL || 'http://localhost:5000';

    if (msg.attachments && msg.attachments.length > 0) {
      return (
        <div>
          {msg.text ? <div className="message-text">{msg.text}</div> : null}
          <div className="attachments-row" style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            {msg.attachments.map((att, i) => {
              let url = att.url;
              if (url && !url.startsWith('http')) {
                url = `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
              }

              const mt = (att.mimetype || '').toLowerCase();
              
              if (mt.startsWith('image/')) {
                return (
                  <div key={i} style={{ position: 'relative' }}>
                    <img 
                      src={url} 
                      alt={att.filename || 'image'} 
                      className="msg-image" 
                      style={{ maxWidth: 220, borderRadius: 8, display: 'block' }} 
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.parentNode.innerHTML = `
                          <div style="padding: 8px; background: #f0f0f0; border-radius: 6px; text-align: center;">
                            <a href="${url}" target="_blank" rel="noreferrer" style="color: blue; text-decoration: none;">
                              🖼️ Tải ảnh: ${att.filename || 'image'}
                            </a>
                          </div>
                        `;
                      }}
                    />
                  </div>
                );
              } else if (mt.startsWith('video/')) {
                return (
                  <div key={i} style={{ position: 'relative' }}>
                    <video 
                      controls 
                      preload="metadata"
                      className="msg-video" 
                      style={{ maxWidth: 300, borderRadius: 8, display: 'block' }} 
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.parentNode.innerHTML = `
                          <div style="padding: 8px; background: #f0f0f0; border-radius: 6px; text-align: center;">
                            <a href="${url}" target="_blank" rel="noreferrer" style="color: blue; text-decoration: none;">
                              🎥 Tải video: ${att.filename || 'video'}
                            </a>
                          </div>
                        `;
                      }}
                    >
                      <source src={url} type={mt} />
                      <source src={url} type="video/mp4" />
                    </video>
                  </div>
                );
              } else {
                return (
                  <div key={i} className="msg-file" style={{ padding: 6, background: '#f5f5f5', borderRadius: 6 }}>
                    <a href={url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                      📎 {att.filename || 'file'}
                    </a>
                  </div>
                );
              }
            })}
          </div>
        </div>
      );
    }
    
    return <div className="message-text">{msg.text}</div>;
  }

  function handleSend(e) {
    e.preventDefault();
    if (!inputValue.trim()) return;
    onSendMessage?.(inputValue.trim());
    setInputValue('');
  }

  function handleKeyPress(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  }

  function openFileSelector() {
    fileInputRef.current?.click();
  }

  function onFileChange(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const allowed = files.filter(f => f.size <= 20 * 1024 * 1024);
    if (allowed.length !== files.length) {
      alert('Một số file bị bỏ vì vượt quá 20MB.');
    }
    const final = allowed.slice(0, 5);

    sendMultipart(final, inputValue || '');
    e.target.value = null;
  }

  return (
    <div className="chat-box">
      <div className='user-info-chatbox'>
        <div className='user-name'>{currentUser?.username || currentUser?.name || ''}</div>
        <div className="chat-icons">
          <i className="fa-solid fa-phone"></i>
          <i className="fa-solid fa-video"></i>
          <i className="fa-solid fa-circle-exclamation"></i>
        </div>
      </div>

      <div className='chat' style={{ flex: 9, overflowY: 'auto', padding: 12 }}>
        {messages.map((msg, index) => {
          const myId = getMyId();
          const isOwn = String(msg.senderId) === String(myId);
          return (
            <div key={msg._id || index} className={`message ${isOwn ? 'own-message' : 'other-message'}`}>
              {renderMessageContent(msg)}
              <div className="message-time">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <form className='chat-input' onSubmit={(e) => { 
        if (sendingFiles) { e.preventDefault(); return; }
        handleSend(e);
      }}>
        <div className='chat-icons-input'>
          <i className='fa-solid fa-paperclip' style={{ cursor: 'pointer' }} onClick={openFileSelector}></i>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip,text/*"
            style={{ display: 'none' }}
            multiple
            onChange={onFileChange}
          />
          <i className='fa-regular fa-face-smile'></i>
          <i className='fa-solid fa-camera'></i>
        </div>

        <input
          type="text"
          name="input-message"
          placeholder="Enter message"
          id="input-message"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyPress}
        />
        <button type="submit" disabled={sendingFiles}>
          {sendingFiles ? `${uploadProgress}%` : '➤'}
        </button>
      </form>
    </div>
  );
}