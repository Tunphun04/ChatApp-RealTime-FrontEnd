import api from '../api/index';
// src/logout.js
export default function handleLogout() {
  localStorage.removeItem('token'); // xóa token
  window.location.href = '/login'; // chuyển hướng về trang login
}
