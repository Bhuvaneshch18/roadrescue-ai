import { useEffect, useState } from 'react';
import { Badge, Button, Card, DialogModal, inputCls } from '../components/ui/Common';
import { loadPartsLive } from '../services/liveServices';
import { dbSavePartOrder } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';
import type { SparePart } from '../types';

export function SparePartsPage() {
  const { customParts, orders, placePartOrder, pushNotification } = useAppStore();
  const [parts, setParts] = useState<SparePart[]>([]);
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [originalOnly, setOriginalOnly] = useState(false);
  const [compareList, setCompareList] = useState<SparePart[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    void loadPartsLive({
      vehicleCategory: categoryFilter,
      originalOnly,
      q: search,
    })
      .then((res) => {
        setParts([...customParts, ...res.parts]);
        setSource(res.source);
      })
      .catch(() => setParts(customParts));
  }, [categoryFilter, originalOnly, search, customParts]);

  const toggleCompare = (p: SparePart) => {
    setCompareList((prev) =>
      prev.some((x) => x.id === p.id) ? prev.filter((x) => x.id !== p.id) : [...prev.slice(-2), p]
    );
  };

  const handleOrder = (p: SparePart, orderType: 'reservation' | 'order') => {
    const o = placePartOrder({
      part_name: p.part_name,
      sku: p.sku,
      quantity: 1,
      total_amount: p.price,
      order_type: orderType,
    });
    void dbSavePartOrder(o, p.id);
    pushNotification({
      category: 'system',
      title: `Part ${orderType} ${o.order_code}`,
      body: `${p.part_name} (₹${p.price}) recorded.`,
      link_path: '/app/parts',
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Spare Parts Marketplace</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
            Original (OEM) and aftermarket compatibility directory. Stock counts reflect the merchant's last update timestamp — never guessed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {source === 'demo_seed' && <Badge tone="amber">Demo stock catalogue</Badge>}
          {compareList.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setCompareOpen(true)}>
              Compare ({compareList.length})
            </Button>
          )}
        </div>
      </div>

      <Card className="grid gap-3 sm:grid-cols-3 sm:items-center">
        <input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search part name, SKU, or brand" aria-label="Search parts" />
        <select className={inputCls} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by vehicle">
          <option value="all">All vehicle types</option>
          <option value="ev">EV</option>
          <option value="car">Car</option>
          <option value="two_wheeler">Two-wheeler</option>
          <option value="truck">Truck</option>
          <option value="bus">Bus</option>
        </select>
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px] text-[var(--ink-secondary)]">
          <input type="checkbox" checked={originalOnly} onChange={(e) => setOriginalOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
          Show Original (OEM) parts only
        </label>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {parts.map((p) => {
          const comparing = compareList.some((x) => x.id === p.id);
          return (
            <Card key={p.id} className="flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={p.is_original ? 'safe' : 'neutral'}>{p.is_original ? 'Original (OEM)' : 'Aftermarket'}</Badge>
                  <span className="font-code text-[12px] text-[var(--ink-muted)]">{p.sku}</span>
                </div>
                <h2 className="m-0 text-[16px] font-semibold">{p.part_name}</h2>
                <span className="text-[13px] text-[var(--ink-secondary)]">{p.brand} — {p.business_name}</span>
                <span className="text-[12px] text-[var(--ink-muted)]">Fits: {p.compatible_categories.join(', ')}</span>
                <span className="text-[12px] text-[var(--ink-muted)] tabular">
                  Stock: {p.stock_qty} (updated {new Date(p.last_inventory_updated_at).toLocaleDateString()})
                </span>
              </div>
              <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
                <strong className="text-[20px] tabular">₹{p.price.toLocaleString()}</strong>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={() => handleOrder(p, 'order')}>Order</Button>
                  <Button size="sm" variant="secondary" onClick={() => handleOrder(p, 'reservation')}>Reserve</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleCompare(p)}>{comparing ? 'Uncompare' : 'Compare'}</Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {orders.length > 0 && (
        <Card>
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Your reservations & orders</h2>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
                <div>
                  <span className="font-code text-[var(--accent-ink)]">{o.order_code}</span> — <strong>{o.part_name}</strong> ({o.order_type})
                </div>
                <Badge tone="ev">{o.delivery_status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <DialogModal open={compareOpen} title="Compare spare parts" onClose={() => setCompareOpen(false)}>
        <div className="grid gap-3">
          {compareList.map((c) => (
            <div key={c.id} className="surface-raised flex items-center justify-between p-3 text-[13px]">
              <div>
                <strong>{c.part_name}</strong>
                <div className="text-[var(--ink-muted)]">{c.brand} / {c.is_original ? 'OEM' : 'Aftermarket'} / {c.compatible_categories.join(', ')}</div>
              </div>
              <strong className="tabular text-[var(--accent-ink)]">₹{c.price}</strong>
            </div>
          ))}
        </div>
      </DialogModal>
    </div>
  );
}
