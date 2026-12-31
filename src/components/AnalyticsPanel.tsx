import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Download, Target, TrendingUp, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const PIE_COLORS = ['#D4AF5A', '#2FB67C', '#56A3E6', '#E58A54', '#C07AD6'];

function getOrderDateKey(createdAtIso: string): string {
  try {
    const d = new Date(createdAtIso);
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  } catch {
    /* ignore */
  }
  return new Date().toISOString().split('T')[0];
}

export const AnalyticsPanel: React.FC<{ flash: (msg: string) => void }> = ({ flash }) => {
  const { orders, billing, theme, formatPrice, updateBilling } = useStore();

  const dailyTarget = Number(billing.dailyBudgetTarget ?? 15000);
  const foodCostPct = Number(billing.foodCostPercent ?? 36);
  const dailyOverhead = Number(billing.dailyFixedExpense ?? 2500);

  const analytics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const dayMap = new Map<
      string,
      { date: string; orders: number; revenue: number; paid: number; pending: number; customers: Set<string> }
    >();
    const dishMap = new Map<string, { name: string; qty: number; revenue: number }>();
    const modeMap = new Map<string, number>();
    const payMap = new Map<string, number>();

    for (const o of valid) {
      const dateKey = getOrderDateKey(o.createdAtIso);
      const day = dayMap.get(dateKey) ?? {
        date: dateKey,
        orders: 0,
        revenue: 0,
        paid: 0,
        pending: 0,
        customers: new Set<string>(),
      };
      day.orders += 1;
      day.revenue += Number(o.total || 0);
      if (o.paymentStatus === 'paid') day.paid += Number(o.total || 0);
      else day.pending += Number(o.total || 0);
      if (o.customerPhone) day.customers.add(o.customerPhone.replace(/\D/g, '').slice(-10));
      dayMap.set(dateKey, day);

      modeMap.set(o.mode, (modeMap.get(o.mode) || 0) + Number(o.total || 0));
      payMap.set(o.paymentMethod.toUpperCase(), (payMap.get(o.paymentMethod.toUpperCase()) || 0) + Number(o.total || 0));

      for (const it of o.items) {
        const key = it.name;
        const d = dishMap.get(key) ?? { name: it.name, qty: 0, revenue: 0 };
        d.qty += it.quantity;
        d.revenue += it.price * it.quantity;
        dishMap.set(key, d);
      }
    }

    const dailyRows = Array.from(dayMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => {
        const foodCost = Math.round((d.revenue * foodCostPct) / 100);
        const totalBudgetCost = foodCost + dailyOverhead;
        const netProfit = d.revenue - totalBudgetCost;
        const marginPct = d.revenue > 0 ? Math.round((netProfit / d.revenue) * 100) : 0;
        const targetPct = dailyTarget > 0 ? Math.min(150, Math.round((d.revenue / dailyTarget) * 100)) : 0;
        return {
          date: d.date,
          shortDate: d.date.slice(5),
          orders: d.orders,
          uniqueCustomers: d.customers.size,
          revenue: Math.round(d.revenue),
          paid: Math.round(d.paid),
          pending: Math.round(d.pending),
          foodCost,
          overhead: dailyOverhead,
          budgetCost: totalBudgetCost,
          netProfit,
          marginPct,
          targetPct,
        };
      });

    const totalRevenue = dailyRows.reduce((s, r) => s + r.revenue, 0);
    const totalCost = dailyRows.reduce((s, r) => s + r.budgetCost, 0);
    const totalProfit = totalRevenue - totalCost;
    const avgMargin = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

    const topDishes = Array.from(dishMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8)
      .map((d) => ({
        ...d,
        shortName: d.name.length > 18 ? d.name.slice(0, 17) + '…' : d.name,
      }));

    const byMode = Array.from(modeMap.entries()).map(([name, value]) => ({
      name: name.toUpperCase(),
      value: Math.round(value),
    }));

    const byPayment = Array.from(payMap.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value),
    }));

    return {
      dailyRows,
      dailyRowsDesc: [...dailyRows].reverse(),
      totalRevenue,
      totalCost,
      totalProfit,
      avgMargin,
      topDishes,
      byMode,
      byPayment,
      totalOrders: valid.length,
    };
  }, [orders, foodCostPct, dailyOverhead, dailyTarget]);

  const exportProfitCsv = () => {
    const header = [
      'Date',
      'Orders',
      'Unique Customers',
      'Gross Revenue',
      'Paid',
      'Pending',
      `Food Cost (${foodCostPct}%)`,
      'Daily Fixed Overhead',
      'Total Cost',
      'Net Profit',
      'Margin %',
      'Budget Target %',
    ];
    const rows = analytics.dailyRowsDesc.map((r) => [
      r.date,
      r.orders,
      r.uniqueCustomers,
      r.revenue,
      r.paid,
      r.pending,
      r.foodCost,
      r.overhead,
      r.budgetCost,
      r.netProfit,
      `${r.marginPct}%`,
      `${r.targetPct}%`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arab-street-daywise-profit-budget.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported day-wise profit & budget CSV.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
            Analytics, Budget &amp; Day-Wise Profit
          </h2>
          <p className="text-xs text-white/65 mt-1">
            Interactive charts explaining daily revenue, budgets, net profit, best-selling dishes, dining modes &amp; payments.
          </p>
        </div>
        <button
          onClick={exportProfitCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/20 hover:bg-white/15 text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export Profit CSV
        </button>
      </div>

      {/* Live Editable Budget & Cost Controls */}
      <div className="rounded-2xl p-4 sm:p-5 border border-white/12 bg-black/25 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="text-white/65 flex items-center gap-1.5 mb-1.5">
            <Target className="w-3.5 h-3.5 text-[#F0D58C]" /> Daily Revenue Target ({billing.currencySymbol})
          </label>
          <input
            type="number"
            min={0}
            value={dailyTarget}
            onChange={(e) => updateBilling({ dailyBudgetTarget: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
          />
        </div>
        <div>
          <label className="text-white/65 flex items-center gap-1.5 mb-1.5">
            <Wallet className="w-3.5 h-3.5 text-[#F0D58C]" /> Est. Food Cost (%)
          </label>
          <input
            type="number"
            min={0}
            max={95}
            value={foodCostPct}
            onChange={(e) => updateBilling({ foodCostPercent: Math.min(95, Math.max(0, Number(e.target.value) || 0)) })}
            className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
          />
        </div>
        <div>
          <label className="text-white/65 flex items-center gap-1.5 mb-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#F0D58C]" /> Daily Rent / Staff Overhead ({billing.currencySymbol})
          </label>
          <input
            type="number"
            min={0}
            value={dailyOverhead}
            onChange={(e) => updateBilling({ dailyFixedExpense: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
          />
        </div>
      </div>

      {/* Profit Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Gross Revenue', val: formatPrice(analytics.totalRevenue), sub: `${analytics.totalOrders} valid orders` },
          { label: 'Est. Total Cost', val: formatPrice(analytics.totalCost), sub: `${foodCostPct}% food + overhead` },
          {
            label: 'Net Profit',
            val: `${analytics.totalProfit < 0 ? '-' : ''}${formatPrice(Math.abs(analytics.totalProfit))}`,
            sub: `${analytics.avgMargin}% profit margin`,
            highlight: analytics.totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300',
          },
          {
            label: 'Best Seller',
            val: analytics.topDishes[0]?.shortName || '—',
            sub: analytics.topDishes[0] ? `${analytics.topDishes[0].qty} sold · ${formatPrice(analytics.topDishes[0].revenue)}` : 'No orders yet',
          },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl p-4 sm:p-5 border border-white/12 bg-black/20">
            <div className="text-[11px] uppercase tracking-widest text-white/60">{k.label}</div>
            <div
              className={`font-display text-xl sm:text-2xl mt-1.5 tabular-nums truncate ${k.highlight || ''}`}
              style={k.highlight ? undefined : { color: theme.accentBright }}
            >
              {k.val}
            </div>
            <div className="text-[11px] text-white/55 mt-1 truncate">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Day-Wise Revenue vs Budget vs Net Profit */}
        <div className="lg:col-span-7 rounded-2xl p-5 border border-white/12 bg-black/20">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Day-Wise Revenue, Cost &amp; Net Profit
            </h3>
          </div>
          <div className="h-72 w-full">
            {analytics.dailyRows.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-white/50">
                Place orders to populate profit &amp; budget trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={analytics.dailyRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="shortDate" stroke="#C8BEAA" fontSize={11} />
                  <YAxis stroke="#C8BEAA" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#05221C',
                      border: `1px solid ${theme.accent}`,
                      borderRadius: '12px',
                      color: '#F8F2E4',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="revenue" name="Revenue" fill={theme.accent} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="budgetCost" name="Budget Cost" fill="#C95F36" radius={[6, 6, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="netProfit"
                    name="Net Profit"
                    stroke="#2FB67C"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Best-Selling Food Items */}
        <div className="lg:col-span-5 rounded-2xl p-5 border border-white/12 bg-black/20">
          <h3 className="font-display text-sm uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: theme.accentBright }}>
            <Award className="w-4 h-4" /> Best-Selling Food Items
          </h3>
          <div className="h-72 w-full">
            {analytics.topDishes.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-white/50">
                No dish sales yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.topDishes} layout="vertical" margin={{ left: 6, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis type="number" stroke="#C8BEAA" fontSize={11} />
                  <YAxis type="category" dataKey="shortName" stroke="#E9DFC8" fontSize={10} width={115} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#05221C',
                      border: `1px solid ${theme.accent}`,
                      borderRadius: '12px',
                      color: '#F8F2E4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="qty" name="Qty Sold" fill={theme.accentBright} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Order Mode Donut */}
        <div className="lg:col-span-6 rounded-2xl p-5 border border-white/12 bg-black/20">
          <h3 className="font-display text-sm uppercase tracking-wider mb-3" style={{ color: theme.accentBright }}>
            Revenue by Order Mode
          </h3>
          <div className="h-60 w-full">
            {analytics.byMode.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-white/50">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={analytics.byMode} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>
                    {analytics.byMode.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatPrice(Number(v))}
                    contentStyle={{
                      backgroundColor: '#05221C',
                      border: `1px solid ${theme.accent}`,
                      borderRadius: '12px',
                      color: '#F8F2E4',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Payment Methods Donut */}
        <div className="lg:col-span-6 rounded-2xl p-5 border border-white/12 bg-black/20">
          <h3 className="font-display text-sm uppercase tracking-wider mb-3" style={{ color: theme.accentBright }}>
            Revenue by Payment Method
          </h3>
          <div className="h-60 w-full">
            {analytics.byPayment.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-white/50">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={analytics.byPayment} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>
                    {analytics.byPayment.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[(idx + 1) % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatPrice(Number(v))}
                    contentStyle={{
                      backgroundColor: '#05221C',
                      border: `1px solid ${theme.accent}`,
                      borderRadius: '12px',
                      color: '#F8F2E4',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Day-Wise Profit & Budget Breakdown Table */}
      <div className="rounded-2xl border border-white/12 bg-black/20 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
            Day-Wise Profit &amp; Budget Ledger
          </h3>
          <span className="text-[11px] text-white/55">Target: {formatPrice(dailyTarget)}/day</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-white/5 text-white/65 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-3 py-3 text-center">Orders</th>
                <th className="px-3 py-3 text-center">Guests</th>
                <th className="px-3 py-3 text-right">Revenue</th>
                <th className="px-3 py-3 text-right">Food Cost</th>
                <th className="px-3 py-3 text-right">Overhead</th>
                <th className="px-3 py-3 text-right">Net Profit</th>
                <th className="px-4 py-3 w-36">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {analytics.dailyRowsDesc.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-white/50">
                    No daily records yet.
                  </td>
                </tr>
              ) : (
                analytics.dailyRowsDesc.map((r) => (
                  <tr key={r.date} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono font-semibold text-white">{r.date}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.orders}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.uniqueCustomers}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums" style={{ color: theme.accentBright }}>
                      {formatPrice(r.revenue)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-white/70">{formatPrice(r.foodCost)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-white/70">{formatPrice(r.overhead)}</td>
                    <td
                      className={`px-3 py-3 text-right font-bold tabular-nums ${
                        r.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {r.netProfit < 0 ? '-' : ''}{formatPrice(Math.abs(r.netProfit))}{' '}
                      <span className="text-[10px] font-normal opacity-80">({r.marginPct}%)</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, r.targetPct)}%`,
                              backgroundColor: r.targetPct >= 100 ? '#2FB67C' : theme.accent,
                            }}
                          />
                        </div>
                        <span className="text-[10px] tabular-nums w-8 text-right">{r.targetPct}%</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
