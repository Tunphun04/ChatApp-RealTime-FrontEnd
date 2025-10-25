import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';  // ✅ import thêm
import api from '../api';                     // ✅ import thêm axios instance
import '../../public/css/Auth-Layout.css';

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/login', {
        username,
        password,
      });
      const { token, user } = res.data;
      if (token) localStorage.setItem('token', token);
      if (user) localStorage.setItem('user', JSON.stringify(user));
      navigate('/home/chat');
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.error || err.response?.data?.message || 'Login failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='Auth-container'>
      <form onSubmit={handleSubmit} className='Auth-Form-Container'>
        <h2>Login</h2>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <input
          className='Auth-Input'
          type='text'
          placeholder='Username'
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <input
          className='Auth-Input'
          type='password'
          placeholder='Password'
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className='Auth-Button' type='submit' disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
        <p>
          You don’t have an account?{' '}
          <strong><a href='/register'>Sign Up</a></strong>
        </p>
      </form>
    </div>
  );
}

export default Login;
