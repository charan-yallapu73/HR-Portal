'use client';

import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { Bell, Menu, Sun, Moon, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HeaderProps {
  onMenuClick: () => void;
  isSidebarCollapsed: boolean;
}

export function Header({ onMenuClick, isSidebarCollapsed }: HeaderProps) {
  const { user, logout } = useAuth();

  return (
    <header
      className={cn(
        'fixed top-0 right-0 z-30 h-16 border-b border-gray-200 bg-white transition-all duration-300',
        isSidebarCollapsed ? 'left-16' : 'left-64'
      )}
    >
      <div className="flex h-full items-center justify-between px-4">
        {/* Left side - Menu button */}
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
            aria-label="Toggle menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {/* Right side - Notifications, User menu */}
        <div className="flex items-center gap-3">
          {/* Notifications */}
          <button className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors">
            <Bell className="h-5 w-5" />
            <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
              3
            </span>
          </button>

          {/* Theme toggle */}
          <button className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors">
            <Sun className="h-5 w-5" />
          </button>

          {/* User menu */}
          <div className="relative">
            <button className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                {user?.employee ? (
                  <span className="text-blue-700 font-medium text-sm">
                    {user.employee.firstName[0]}{user.employee.lastName[0]}
                  </span>
                ) : (
                  <User className="h-4 w-4 text-blue-700" />
                )}
              </div>
              <span className="hidden sm:block text-sm font-medium text-gray-700">
                {user?.employee ? `${user.employee.firstName} ${user.employee.lastName}` : user?.email}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}