import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom'; // ✅ thêm để điều hướng
import api from '../api'; // ✅ import axios instance đã config baseURL
import '../../public/css/Auth-Layout.css';

function Signup() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rePassword, setRePassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Xử lý submit form
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    if (password !== rePassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      // ✅ Gọi API backend đăng ký
      const res = await api.post('/register', {
        username,
        password,
        rePassword
      });

      // Nếu backend trả token, bạn có thể lưu luôn
      const { token, user } = res.data;
      if (token) localStorage.setItem('token', token);
      if (user) localStorage.setItem('user', JSON.stringify(user));

      // ✅ Chuyển hướng sau khi đăng ký thành công
      navigate('/home');
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.error || err.response?.data?.message || 'Register failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="Auth-container">
      <form onSubmit={handleSubmit} className="Auth-Form-Container">
        <h2>Register</h2>

        {error && <p style={{ color: 'red' }}>{error}</p>}

        <input
          className="Auth-Input"
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <input
          className="Auth-Input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <input
          className="Auth-Input"
          type="password"
          placeholder="Confirm Password"
          value={rePassword}
          onChange={(e) => setRePassword(e.target.value)}
          required
        />

        <button className="Auth-Button" type="submit" disabled={loading}>
          {loading ? 'Registering...' : 'Sign Up'}
        </button>

        <p>
          Already have an account?{' '}
          <strong><a href="/">Log In</a></strong>
        </p>
      </form>
    </div>
  );
}

export default Signup;
