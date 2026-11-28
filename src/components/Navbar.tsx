import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { CurrencyCode } from '../types/store';

export function Navbar() {
  const {
    currentPath,
    navigate,
    user,
    settings,
    currency,
    setCurrency,
    cart,
    setIsBagOpen,
    setIsAuthOpen,
  } = useStore();

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const announcement = settings.store_announcement;
  const showAnnouncement = announcement?.enabled !== false && !bannerDismissed;
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinks = [
    { label: 'Shop', href: '/shop' },
    { label: 'New Arrivals', href: '/shop?newArrivals=true' },
    { label: 'Track Order', href: '/track-order' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  const isActive = (href: string) => {
    const base = href.split('?')[0];
    if (base === '/shop' && href.includes('newArrivals')) {
      return currentPath.includes('newArrivals=true');
    }
    if (base === '/shop') {
      return currentPath === '/shop' || (currentPath.startsWith('/shop?') && !currentPath.includes('newArrivals=true'));
    }
    return currentPath === base;
  };

  return (
    <div className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#E5E0D8]">
      {showAnnouncement && (
        <div className="bg-[#111111] text-[#F8F6F2] text-xs py-1.5 px-4 flex items-center justify-between">
          <div className="w-6 shrink-0" />
          <p className="text-center truncate tracking-wide">
            {announcement?.text ||
              'Complimentary Lagos & Abuja express delivery on orders above ₦150,000 · Worldwide shipping'}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="w-6 h-6 flex items-center justify-center text-[#A8A095] hover:text-white transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden w-11 h-11 -ml-2 flex items-center justify-center text-[#111111]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-2xl sm:text-[26px] font-semibold tracking-[0.14em] text-[#111111] whitespace-nowrap shrink-0"
          >
            MIMLAPOSH
          </a>
        </div>

        {/* Zone 2: Concise single-line Navigation Links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#524E49]"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                navigate(link.href);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                isActive(link.href)
                  ? 'text-[#111111] border-[#C5A059]'
                  : 'border-transparent hover:text-[#111111] hover:border-[#C5A059]/60'
              }`}
            >
              {link.label}
            </a>
          ))}
          {isAdmin && (
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                navigate('/admin');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath.startsWith('/admin')
                  ? 'text-[#111111] border-[#C5A059]'
                  : 'text-[#9A7835] border-transparent hover:border-[#C5A059]'
              }`}
            >
              Admin
            </a>
          )}
        </nav>

        {/* Zone 3: Utility Action Group */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <label className="sr-only" htmlFor="currency-selector">
            Select currency
          </label>
          <select
            id="currency-selector"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="hidden sm:block text-xs font-mono font-medium bg-transparent border border-[#E5E0D8] rounded px-2 py-1.5 text-[#111111] cursor-pointer hover:border-[#C5A059] transition-colors"
          >
            <option value="NGN">NGN ₦</option>
            <option value="USD">USD $</option>
            <option value="GBP">GBP £</option>
          </select>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search products"
            className="w-10 h-10 flex items-center justify-center text-[#111111] hover:text-[#C5A059] transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => (user ? navigate('/account') : setIsAuthOpen(true))}
            aria-label={user ? 'Customer account' : 'Sign in'}
            className="w-10 h-10 flex items-center justify-center text-[#111111] hover:text-[#C5A059] transition-colors"
          >
            <User className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setIsBagOpen(true)}
            aria-label="Open shopping bag"
            className="relative h-10 px-2.5 flex items-center gap-1.5 text-[#111111] hover:text-[#C5A059] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            <span className="text-xs font-mono tabular-nums font-medium">
              {cart.totalCount}
            </span>
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E5E0D8] bg-[#FAF9F6] px-4 sm:px-6 lg:px-8 py-3">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-2xl mx-auto flex items-center gap-3"
          >
            <Search className="w-4 h-4 text-[#736D65] shrink-0" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search heels, handbags, silk dresses, loafers, belts..."
              autoFocus
              className="w-full bg-transparent text-sm text-[#111111] placeholder-[#8A8278] focus:outline-none py-1.5"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#111111] text-white text-xs font-medium tracking-wide hover:bg-[#2A2A2A] transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="p-1.5 text-[#736D65] hover:text-[#111111]"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E0D8] bg-[#FFFFFF] px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigate(link.href);
              }}
              className="block py-2.5 text-sm font-medium text-[#111111] border-b border-[#F2EFEA]"
            >
              {link.label}
            </a>
          ))}
          {isAdmin && (
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigate('/admin');
              }}
              className="block py-2.5 text-sm font-semibold text-[#9A7835] border-b border-[#F2EFEA]"
            >
              Admin Dashboard
            </a>
          )}
          <div className="pt-2 flex items-center justify-between">
            <span className="text-xs text-[#6E675F]">Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="text-xs font-mono border border-[#E5E0D8] rounded px-2.5 py-1.5"
            >
              <option value="NGN">NGN ₦</option>
              <option value="USD">USD $</option>
              <option value="GBP">GBP £</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
