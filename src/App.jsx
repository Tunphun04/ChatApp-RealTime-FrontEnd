// src/App.jsx
import React, { useEffect, useState } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import AuthForm from "./Layouts/Auth-Layout";
import Home from "./Layouts/home-layout";

function ProtectedRoute({ children }) {
  const [checking, setChecking] = useState(true);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setOk(false);
      setChecking(false);
      return;
    }
    // Giả sử token tồn tại là hợp lệ
    setOk(true);
    setChecking(false);
  }, []);

  if (checking) return <div>Loading...</div>;
  if (!ok) return <Navigate to="/login" replace />;

  return children;
}

function AppContent() {
  const location = useLocation();

  useEffect(() => {
    const root = document.getElementById("root");
    root.className = "";
    if (location.pathname === "/" || location.pathname === "/register" || location.pathname === "/login") {
      root.classList.add("root");
    } else if (location.pathname.startsWith("/home")) {
      root.classList.add("home-root");
    }
  }, [location]);

  return (
    <Routes>
      <Route path="/*" element={<AuthForm />} />
      <Route
        path="/home/*"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
