import React from 'react';
import { ModernLoader } from './ModernLoader';

export function LoadingSpinner({
  label = 'Loading…',
  sub = '',
  type = 'card',
  size = 'md'
}) {
  return <ModernLoader type={type} text={label} sub={sub} size={size} />;
}
