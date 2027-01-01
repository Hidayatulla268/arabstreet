import type { BillingSettings, BillingStyleId, StoreOrder, ThemeSettings } from '../types/store';

function esc(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildInvoiceHtml(
  order: StoreOrder,
  billing: BillingSettings,
  theme: ThemeSettings,
  overrideStyle?: BillingStyleId
): string {
  const style = overrideStyle ?? billing.style;
  const sym = esc(billing.currencySymbol);
  const fmt = (n: number) => `${sym}${Math.round(n).toLocaleString('en-IN')}`;

  if (style === 'thermal-pos') {
    const itemRows = order.items
      .map((it) => {
        const label = `${esc(it.name)}${it.variantLabel ? ` (${esc(it.variantLabel)})` : ''}`;
        return `
          <tr>
            <td class="item-name">${label}<br><span class="muted">${it.quantity} × ${fmt(it.price)}</span></td>
            <td class="amt">${fmt(it.price * it.quantity)}</td>
          </tr>`;
      })
      .join('');

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Bill ${esc(order.orderId)}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 6px 8px;
      width: 76mm;
      font-family: "Courier New", Courier, monospace;
      font-size: 11px;
      line-height: 1.38;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .muted { color: #333; font-size: 9.5px; }
    .title { font-size: 16px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .dash { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { vertical-align: top; padding: 2px 0; }
    .amt { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .item-name { padding-right: 6px; word-break: break-word; }
    .total-row td { font-size: 14px; font-weight: 700; padding-top: 4px; border-top: 1px solid #000; }
    .kv { display: flex; justify-content: space-between; gap: 6px; font-size: 10.5px; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">${esc(theme.restaurantName)}</div>
    <div style="font-size:10px;text-transform:uppercase;">${esc(theme.restaurantSubtitle)}</div>
    <div class="muted">${esc(theme.phoneDisplay)}</div>
    ${theme.address ? `<div class="muted">${esc(theme.address)}</div>` : ''}
    ${billing.gstEnabled && billing.gstin ? `<div class="muted">GSTIN: ${esc(billing.gstin)}</div>` : ''}
  </div>

  <div class="dash"></div>
  <div class="kv"><span><span class="bold">BILL:</span> ${esc(order.orderId)}</span><span>${esc(order.placedAt)}</span></div>
  <div class="kv"><span><span class="bold">MODE:</span> ${esc(order.mode.toUpperCase())}</span><span>${esc(order.spiceLevel)}</span></div>
  <div style="font-size:10.5px;"><span class="bold">GUEST:</span> ${esc(order.customerName)} (${esc(order.customerPhone)})</div>
  <div style="font-size:10px;"><span class="bold">DEST:</span> ${esc(order.addressOrTable)}</div>

  <div class="dash"></div>
  <table>
    <thead>
      <tr class="bold" style="font-size:10px;">
        <td style="border-bottom:1px dashed #000;">ITEM / QTY × RATE</td>
        <td class="amt" style="border-bottom:1px dashed #000;">AMT</td>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="dash"></div>
  <table>
    <tr><td>Subtotal</td><td class="amt">${fmt(order.subtotal)}</td></tr>
    ${order.discount > 0 ? `<tr><td>Discount ${order.promoCode ? `(${esc(order.promoCode)})` : ''}</td><td class="amt">-${fmt(order.discount)}</td></tr>` : ''}
    ${order.serviceCharge > 0 ? `<tr><td>Service Charge (${billing.serviceChargeRate}%)</td><td class="amt">${fmt(order.serviceCharge)}</td></tr>` : ''}
    ${order.deliveryFee > 0 ? `<tr><td>Delivery Fee</td><td class="amt">${fmt(order.deliveryFee)}</td></tr>` : ''}
    ${order.packagingFee > 0 ? `<tr><td>Packaging</td><td class="amt">${fmt(order.packagingFee)}</td></tr>` : ''}
    ${order.gst > 0 ? `<tr><td>GST (${billing.gstRate}%)</td><td class="amt">${fmt(order.gst)}</td></tr>` : ''}
    <tr class="total-row"><td>GRAND TOTAL</td><td class="amt">${fmt(order.total)}</td></tr>
  </table>

  <div class="dash"></div>
  <div class="center">
    <div class="bold" style="font-size:10.5px;">PAYMENT: ${esc(order.paymentMethod.toUpperCase())} · ${esc(order.paymentStatus.toUpperCase())}</div>
    ${order.transactionRef ? `<div class="muted">REF: ${esc(order.transactionRef)}</div>` : ''}
    ${order.notes ? `<div class="muted" style="margin-top:4px;">Note: ${esc(order.notes)}</div>` : ''}
    <div style="margin-top:8px;font-size:10px;">${esc(billing.footerNote)}</div>
    <div class="muted" style="margin-top:4px;">*** THANK YOU · VISIT AGAIN ***</div>
  </div>
</body>
</html>`;
  }

  // Standard crisp A4/A5 Invoice for both "royal-emerald" and "ivory-classic"
  const isRoyal = style === 'royal-emerald';
  const headerBg = isRoyal ? theme.bgDeep : '#F5EFE0';
  const headerText = isRoyal ? theme.accentBright : theme.surfaceText;
  const headerSub = isRoyal ? '#E9DFC8' : '#564B3A';
  const borderColor = isRoyal ? theme.accent : '#C8B07B';

  const itemRows = order.items
    .map(
      (it, idx) => `
      <tr>
        <td class="c">${idx + 1}</td>
        <td>
          <strong>${esc(it.name)}</strong>
          ${it.variantLabel ? `<span class="sub"> (${esc(it.variantLabel)})</span>` : ''}
        </td>
        <td class="c">${it.quantity}</td>
        <td class="r">${fmt(it.price)}</td>
        <td class="r"><strong>${fmt(it.price * it.quantity)}</strong></td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(order.orderId)} — ${esc(theme.restaurantName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
      color: #1A1A1A;
      background: #FFFFFF;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      border: 1.5px solid ${borderColor};
      border-radius: 10px;
      overflow: hidden;
    }
    .header {
      background: ${headerBg};
      color: ${headerText};
      padding: 18px 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid ${borderColor};
    }
    .brand { font-family: Georgia, serif; font-size: 22px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0; }
    .subbrand { font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: ${headerSub}; margin-top: 2px; }
    .inv-meta { text-align: right; color: ${headerSub}; font-size: 11px; }
    .inv-id { font-family: "Courier New", monospace; font-size: 15px; font-weight: 700; color: ${headerText}; }
    .body { padding: 18px 22px; }
    .grid {
      display: flex;
      justify-content: space-between;
      gap: 20px;
      padding-bottom: 14px;
      margin-bottom: 14px;
      border-bottom: 1px solid #E2D8C0;
      font-size: 11.5px;
    }
    .label { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #7A6B52; margin-bottom: 3px; }
    .badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      background: ${order.paymentStatus === 'paid' ? '#E5F5EC' : '#FEF4DF'};
      color: ${order.paymentStatus === 'paid' ? '#146C3B' : '#965F06'};
      border: 1px solid ${order.paymentStatus === 'paid' ? '#8BD0A8' : '#EBC97C'};
    }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    table.items th {
      background: #F4EFE3;
      color: #3D3324;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 8px 10px;
      border-top: 1px solid #D9CCA8;
      border-bottom: 1px solid #D9CCA8;
      text-align: left;
    }
    table.items td {
      padding: 8px 10px;
      border-bottom: 1px solid #EFE8D8;
      vertical-align: top;
      font-size: 11.5px;
    }
    .c { text-align: center !important; }
    .r { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .sub { color: #666; font-size: 10.5px; }
    .totals-wrap { display: flex; justify-content: flex-end; }
    table.totals { width: 260px; border-collapse: collapse; font-size: 11.5px; }
    table.totals td { padding: 4px 0; }
    table.totals tr.grand td {
      padding-top: 9px;
      margin-top: 4px;
      border-top: 2px solid ${borderColor};
      font-size: 16px;
      font-weight: 700;
      color: ${isRoyal ? theme.bgDeep : '#1A1A1A'};
    }
    .footer {
      background: #F9F6EE;
      border-top: 1px solid #E2D8C0;
      padding: 12px 22px;
      text-align: center;
      font-size: 11px;
      color: #5C503C;
      font-style: italic;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">${esc(theme.restaurantName)}</h1>
        <div class="subbrand">${esc(theme.restaurantSubtitle)}</div>
        <div style="font-size:10.5px;color:${headerSub};margin-top:6px;">
          ${esc(theme.phoneDisplay)}${billing.gstEnabled && billing.gstin ? ` · GSTIN: ${esc(billing.gstin)}` : ''}
        </div>
        ${theme.address ? `<div style="font-size:10px;color:${headerSub};">${esc(theme.address)}</div>` : ''}
      </div>
      <div class="inv-meta">
        <div style="text-transform:uppercase;letter-spacing:0.15em;font-size:9.5px;">Tax Invoice</div>
        <div class="inv-id">${esc(order.orderId)}</div>
        <div>${esc(order.placedAt)} · ${esc(order.mode.toUpperCase())}</div>
        <div>Spice: ${esc(order.spiceLevel)}</div>
      </div>
    </div>

    <div class="body">
      <div class="grid">
        <div>
          <div class="label">Bill To</div>
          <div><strong>${esc(order.customerName)}</strong></div>
          <div>${esc(order.customerPhone)}</div>
          <div class="sub">${esc(order.addressOrTable)}</div>
          ${order.notes ? `<div class="sub" style="margin-top:3px;">Note: ${esc(order.notes)}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div class="label">Payment Details</div>
          <div class="badge">${esc(order.paymentMethod.toUpperCase())} · ${esc(order.paymentStatus)}</div>
          ${order.transactionRef ? `<div class="sub" style="font-family:monospace;margin-top:4px;">Ref: ${esc(order.transactionRef)}</div>` : ''}
        </div>
      </div>

      <table class="items">
        <thead>
          <tr>
            <th class="c" style="width:36px;">#</th>
            <th>Item Description</th>
            <th class="c" style="width:52px;">Qty</th>
            <th class="r" style="width:82px;">Rate</th>
            <th class="r" style="width:94px;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <div class="totals-wrap">
        <table class="totals">
          <tr><td>Subtotal</td><td class="r">${fmt(order.subtotal)}</td></tr>
          ${order.discount > 0 ? `<tr style="color:#146C3B;"><td>Discount ${order.promoCode ? `(${esc(order.promoCode)})` : ''}</td><td class="r">-${fmt(order.discount)}</td></tr>` : ''}
          ${order.serviceCharge > 0 ? `<tr><td>Service Charge (${billing.serviceChargeRate}%)</td><td class="r">${fmt(order.serviceCharge)}</td></tr>` : ''}
          ${order.deliveryFee > 0 ? `<tr><td>Delivery Fee</td><td class="r">${fmt(order.deliveryFee)}</td></tr>` : ''}
          ${order.packagingFee > 0 ? `<tr><td>Packaging</td><td class="r">${fmt(order.packagingFee)}</td></tr>` : ''}
          ${order.gst > 0 ? `<tr><td>GST (${billing.gstRate}%)</td><td class="r">${fmt(order.gst)}</td></tr>` : ''}
          <tr class="grand"><td>Grand Total</td><td class="r">${fmt(order.total)}</td></tr>
        </table>
      </div>
    </div>

    <div class="footer">${esc(billing.footerNote)}</div>
  </div>
</body>
</html>`;
}

/**
 * Prints the invoice cleanly and instantaneously using an isolated hidden iframe
 * (never rasterizes the full 198-image React website and never gets cropped by modals).
 */
export function printInvoice(
  order: StoreOrder,
  billing: BillingSettings,
  theme: ThemeSettings,
  overrideStyle?: BillingStyleId
) {
  const html = buildInvoiceHtml(order, billing, theme, overrideStyle);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  // Trigger immediately once the tiny static document finishes parsing
  if (doc.readyState === 'complete') {
    window.setTimeout(triggerPrint, 80);
  } else {
    iframe.onload = () => window.setTimeout(triggerPrint, 80);
  }
}
