'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { getStatusColor } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'status';
  status?: string;
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', status, children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium';

    if (variant === 'status' && status) {
      return (
        <span ref={ref} className={cn(baseStyles, getStatusColor(status), className)} {...props}>
          {children || status}
        </span>
      );
    }

    return (
      <span ref={ref} className={cn(baseStyles, 'bg-gray-100 text-gray-800', className)} {...props}>
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';