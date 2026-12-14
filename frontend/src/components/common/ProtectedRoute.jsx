import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ModernLoader } from './ModernLoader';

export function ProtectedRoute({ children, requiredPermissions = [] }) {
  const { user, loading, hasAnyPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <ModernLoader
        type="fullscreen"
        text="Apollo Tyres Ltd — Visitor Assessment"
        sub="Verifying authorized corporate session..."
        size="lg"
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermissions.length > 0 && !hasAnyPermission(requiredPermissions)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
