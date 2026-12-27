
import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { API_BASE } from "../config/api";

function ProtectedRoute({ children }) {
  const [authenticated, setAuthenticated] = useState(null);

  useEffect(() => {
    let logoutTimer;

    const logout = () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setAuthenticated(false);
    };

    const verifyToken = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setAuthenticated(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE}/api/auth/me`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (!response.ok) {
          logout();
          return;
        }

        // Read JWT expiry time
        const payload = JSON.parse(
          atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
        );

        const expiryTime = payload.exp * 1000;
        const remainingTime = expiryTime - Date.now();

        if (!payload.exp || remainingTime <= 0) {
          logout();
          return;
        }

        // Automatically logout when token expires
        logoutTimer = setTimeout(() => {
          logout();
        }, remainingTime);

        setAuthenticated(true);

      } catch (error) {
        console.error("Authentication error:", error);
        setAuthenticated(false);
      }
    };

    verifyToken();

    return () => {
      clearTimeout(logoutTimer);
    };

  }, []);

  if (authenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080f1c] text-white">
        Checking login...
      </div>
    );
  }

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
