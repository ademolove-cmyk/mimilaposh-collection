import { LogOut, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { OrderRecord, Product, ShippingAddress } from '../types/store';

export function AccountPage() {
  const {
    user,
    authLoading,
    setIsAuthOpen,
    logout,
    apiFetch,
    refreshBootstrap,
    formatPrice,
    navigate,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<'orders' | 'wishlist' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Lagos');
  const [addrCountry, setAddrCountry] = useState('Nigeria');

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setAddrName(user.fullName || '');
    setAddrPhone(user.phone || '');

    apiFetch<OrderRecord[]>('/api/account/orders').then(setOrders).catch(() => {});
    apiFetch<Product[]>('/api/account/wishlist').then(setWishlist).catch(() => {});
    apiFetch<ShippingAddress[]>('/api/account/addresses').then(setAddresses).catch(() => {});
  }, [apiFetch, user]);

  if (authLoading) {
    return (
      <main className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-40 bg-[#FAF9F6] animate-pulse" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#111111]">
          Sign In to Your Account
        </h1>
        <p className="mt-2 text-sm text-[#6E675F]">
          View your orders, saved delivery addresses, and curated wishlist.
        </p>
        <button
          type="button"
          onClick={() => setIsAuthOpen(true)}
          className="mt-6 px-7 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
        >
          Sign In / Register
        </button>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      await refreshBootstrap();
      showToast('Profile updated.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<ShippingAddress>('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          fullName: addrName,
          phone: addrPhone,
          streetAddress: addrStreet,
          city: addrCity,
          state: addrState,
          country: addrCountry,
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [created, ...prev]);
      setShowAddrForm(false);
      setAddrStreet('');
      setAddrCity('');
      showToast('Delivery address saved.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast('Address removed.', 'info');
    } catch {
      showToast('Unable to remove address.', 'error');
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-6 border-b border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
            Client Account
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#111111]">
            Welcome, {user.fullName || user.email}
          </h1>
          <p className="text-xs text-[#6E675F] mt-0.5">{user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {(user.role === 'admin' || user.role === 'super_admin') && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 border border-[#D4CEC4] text-xs font-medium text-[#524E49] hover:text-[#111111] inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#E5E0D8] pb-3">
        {(
          [
            ['orders', `Orders (${orders.length})`],
            ['wishlist', `Wishlist (${wishlist.length})`],
            ['addresses', `Addresses (${addresses.length})`],
            ['profile', 'Profile Settings'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-xs font-medium transition-colors ${
              tab === key
                ? 'bg-[#111111] text-white'
                : 'bg-[#FAF9F6] text-[#524E49] border border-[#E5E0D8] hover:text-[#111111]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="p-12 border border-[#E5E0D8] bg-[#FAF9F6] text-center">
                <Package className="w-8 h-8 mx-auto text-[#8A8278]" />
                <p className="mt-3 font-display text-2xl font-semibold">No orders yet</p>
                <p className="mt-1 text-sm text-[#6E675F]">
                  Your completed and pending Mimlaposh orders will appear here.
                </p>
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="border border-[#E5E0D8] bg-white p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
                    <div>
                      <span className="font-mono text-sm font-semibold text-[#111111]">
                        {o.orderReference}
                      </span>
                      <span className="mx-2 text-[#C7C1B7]">·</span>
                      <span className="text-xs text-[#6E675F]">
                        {new Date(o.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="font-semibold text-[#111111]">{o.status}</span>
                      <span className="capitalize text-[#6E675F]">
                        Payment: {o.paymentStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/track-order?ref=${encodeURIComponent(o.orderReference)}`)
                        }
                        className="underline font-medium text-[#9A7835]"
                      >
                        Track
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    {o.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          {item.productNameSnapshot} ({item.sizeSnapshot}) × {item.quantity}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatPrice(item.lineTotalKobo)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[#EFECE6] flex justify-between text-sm font-semibold">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatPrice(o.totalKobo)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            {wishlist.length === 0 ? (
              <div className="p-12 border border-[#E5E0D8] bg-[#FAF9F6] text-center">
                <p className="font-display text-2xl font-semibold">Your wishlist is empty</p>
                <p className="mt-1 text-sm text-[#6E675F]">
                  Tap the heart icon on any piece to save it for later.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {wishlist.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="font-display text-2xl font-semibold">Saved Delivery Addresses</h2>
              <button
                type="button"
                onClick={() => setShowAddrForm((v) => !v)}
                className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Address</span>
              </button>
            </div>

            {showAddrForm && (
              <form
                onSubmit={handleAddAddress}
                className="border border-[#E5E0D8] bg-[#FAF9F6] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Label (e.g. Home, Office)"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Recipient Full Name"
                  value={addrName}
                  onChange={(e) => setAddrName(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Street Address"
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Country"
                  value={addrCountry}
                  onChange={(e) => setAddrCountry(e.target.value)}
                  className="px-3 py-2 border border-[#D4CEC4] bg-white text-sm"
                />
                <div className="sm:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    Save Address
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddrForm(false)}
                    className="px-5 py-2.5 border border-[#D4CEC4] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div key={addr.id} className="border border-[#E5E0D8] p-5 bg-white flex justify-between">
                  <div className="text-sm">
                    <p className="font-semibold text-[#111111] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#9A7835]" />
                      <span>{addr.label}</span>
                      {addr.isDefault && (
                        <span className="text-[11px] text-[#736D65] font-normal">· Default</span>
                      )}
                    </p>
                    <p className="mt-1 text-[#111111]">{addr.fullName}</p>
                    <p className="text-xs text-[#6E675F]">{addr.phone}</p>
                    <p className="text-xs text-[#524E49] mt-1">
                      {addr.streetAddress}, {addr.city}, {addr.state}, {addr.country}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="text-[#736D65] hover:text-[#B91C1C] self-start"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-md space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-3 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.14em]"
            >
              {savingProfile ? 'Saving...' : 'Update Profile'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
