// src/utils/auth.js
export function getMyId() {
  try {
    const me = localStorage.getItem('me');
    if (me) {
      const parsed = JSON.parse(me);
      const id = parsed._id || parsed.id || parsed.userId || parsed.user_id;
      return id ? String(id) : null;
    }
  } catch (e) {
    console.error('getMyId parse error:', e); // Log lỗi nếu có
  }
  return null;
}