import api from '../services/api';

/**
 * Download broker enquiries CSV using authenticated API client (sends Bearer token + cookies).
 */
export async function downloadEnquiriesCsv() {
  const token = localStorage.getItem('finvexa_token');
  const baseUrl = api.defaults.baseURL || '/api';
  const res = await fetch(`${baseUrl}/admin/enquiries/export-csv`, {
    method: 'GET',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

  if (!res.ok) {
    throw new Error('Failed to export CSV records.');
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `finvexa-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function escapePdfText(str = '') {
  return String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildAndDownloadPdf(lines, filename) {
  const pages = [];
  let currentLines = [];
  let y = 780;

  for (const line of lines) {
    const step = line.size >= 14 ? 22 : 15;
    if (y < 50 && currentLines.length > 0) {
      pages.push(currentLines);
      currentLines = [];
      y = 780;
    }
    currentLines.push({ ...line, y });
    y -= step;
  }
  if (currentLines.length > 0) {
    pages.push(currentLines);
  }
  if (pages.length === 0) {
    pages.push([{ text: 'No records available.', size: 10, bold: false, y: 780 }]);
  }

  const objects = [];
  const pageCount = pages.length;
  const font1Id = 3 + pageCount * 2;
  const font2Id = font1Id + 1;
  const pageIds = [];

  for (let i = 0; i < pageCount; i += 1) {
    pageIds.push(3 + i * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  for (let i = 0; i < pageCount; i += 1) {
    const pageId = 3 + i * 2;
    const contentId = pageId + 1;
    let streamOps = 'BT\n';
    for (const line of pages[i]) {
      const fontKey = line.bold ? '/F2' : '/F1';
      streamOps += `${fontKey} ${line.size} Tf\n1 0 0 1 36 ${line.y} Tm\n(${escapePdfText(line.text)}) Tj\n`;
    }
    streamOps += 'ET\n';

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R >> >> >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamOps.length} >>\nstream\n${streamOps}endstream\nendobj\n`
    );
  }

  objects.push(`${font1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n`);
  objects.push(`${font2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

/**
 * Generate and download a clean PDF report for the Admin Overview & Broker Enquiries.
 */
export function downloadOverviewPdf({ stats = {}, recentEnquiries = [] } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    { text: 'GrowSmart - Executive Overview & Desk Report', size: 15, bold: true },
    { text: `Generated on: ${new Date().toLocaleString('en-IN')}`, size: 9, bold: false },
    { text: '--------------------------------------------------------------------------', size: 9, bold: false },
    { text: 'CLIENT & OPERATIONS SUMMARY', size: 11, bold: true },
    {
      text: `Total Client: ${stats?.totalClients || 0}   |   Approved: ${stats?.approvedClients || 0}   |   Pending: ${stats?.pendingClients || 0}   |   Reject: ${stats?.rejectedClients || 0}   |   Blocked: ${stats?.blockedClients || 0}`,
      size: 10,
      bold: false
    },
    {
      text: `Pending PayIn/Out: ${stats?.pendingFundRequests || 0}   |   New Enquiries: ${stats?.newEnquiries || 0}   |   Active Equities: ${stats?.totalStocks || 0}   |   Support Inbox: ${stats?.newMessages || 0}`,
      size: 10,
      bold: false
    },
    { text: '--------------------------------------------------------------------------', size: 9, bold: false },
    { text: 'LATEST BROKER ENQUIRIES', size: 11, bold: true },
    { text: 'Ticket ID             Type    Security        Client                    Status', size: 9, bold: true }
  ];

  if (recentEnquiries.length === 0) {
    lines.push({ text: 'No broker enquiries recorded.', size: 9, bold: false });
  } else {
    for (const enq of recentEnquiries.slice(0, 20)) {
      const ref = String(enq.reference_id || '-').padEnd(21, ' ').slice(0, 21);
      const type = String(enq.enquiry_type || '-').padEnd(7, ' ').slice(0, 7);
      const sec = String(enq.stock_symbol || '-').padEnd(15, ' ').slice(0, 15);
      const cli = String(enq.client_name || '-').padEnd(25, ' ').slice(0, 25);
      const st = String(enq.status || '-');
      lines.push({ text: `${ref} ${type} ${sec} ${cli} ${st}`, size: 9, bold: false });
    }
  }

  buildAndDownloadPdf(lines, `finvexa-overview-report-${today}.pdf`);
}

/**
 * Generate and download a clean PDF report for Transaction History.
 */
export function downloadTransactionsPdf(transactions = []) {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    { text: 'GrowSmart - Client Transaction History Report', size: 15, bold: true },
    { text: `Generated on: ${new Date().toLocaleString('en-IN')} | Records: ${transactions.length}`, size: 9, bold: false },
    { text: '------------------------------------------------------------------------------', size: 9, bold: false },
    { text: 'Ref ID            Client            Type    Amount(INR)   Mode     Status', size: 9, bold: true }
  ];

  if (transactions.length === 0) {
    lines.push({ text: 'No transactions matched the current filter.', size: 9, bold: false });
  } else {
    for (const t of transactions.slice(0, 38)) {
      const ref = String(t.reference_id || '-').padEnd(17, ' ').slice(0, 17);
      const client = String(t.client_code || t.client_name || '-').padEnd(17, ' ').slice(0, 17);
      const type = String(t.txn_type || '-').padEnd(7, ' ').slice(0, 7);
      const amt = String(Math.round(Number(t.amount || 0)).toLocaleString('en-IN')).padEnd(13, ' ').slice(0, 13);
      const mode = String(t.payment_method || '-').padEnd(8, ' ').slice(0, 8);
      const status = String(t.status || '-');
      lines.push({ text: `${ref} ${client} ${type} ${amt} ${mode} ${status}`, size: 9, bold: false });
    }
  }

  buildAndDownloadPdf(lines, `finvexa-transaction-history-${today}.pdf`);
}

/**
 * Generate and download a clean PDF report for Broker Enquiries.
 */
export function downloadEnquiriesPdf(enquiries = []) {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    { text: 'GrowSmart - Broker Enquiries Report', size: 15, bold: true },
    { text: `Generated on: ${new Date().toLocaleString('en-IN')} | Records: ${enquiries.length}`, size: 9, bold: false },
    { text: '------------------------------------------------------------------------------', size: 9, bold: false },
    { text: 'Ticket ID         Type    Security       Client                   Status', size: 9, bold: true }
  ];

  if (enquiries.length === 0) {
    lines.push({ text: 'No broker enquiries matched the current filter.', size: 9, bold: false });
  } else {
    for (const enq of enquiries.slice(0, 38)) {
      const ref = String(enq.reference_id || '-').padEnd(17, ' ').slice(0, 17);
      const type = String(enq.enquiry_type || '-').padEnd(7, ' ').slice(0, 7);
      const sec = String(enq.stock_symbol || '-').padEnd(14, ' ').slice(0, 14);
      const cli = String(enq.full_name || enq.client_name || '-').padEnd(24, ' ').slice(0, 24);
      const st = String(enq.status || '-');
      lines.push({ text: `${ref} ${type} ${sec} ${cli} ${st}`, size: 9, bold: false });
    }
  }

  buildAndDownloadPdf(lines, `finvexa-enquiries-${today}.pdf`);
}

/**
 * Generate and download a PDF report for Broker/Admin Trades (New Order / Open / Holding / Closed).
 */
export function downloadTradesPdf({ activeTab = 'open-position', trades = [], summary = {}, brokerCode = '' } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const tabLabels = {
    'new-order': 'All Client Trades',
    'open-position': 'Open Positions',
    'holding-position': 'Holding Positions',
    closed: 'Closed History',
  };
  const label = tabLabels[activeTab] || 'Trades Report';

  const lines = [
    { text: `GrowSmart - ${label} Report`, size: 15, bold: true },
    {
      text: `Generated: ${new Date().toLocaleString('en-IN')}${brokerCode ? `  |  Broker ID: ${brokerCode}` : ''}`,
      size: 9,
      bold: false,
    },
    { text: '--------------------------------------------------------------------------', size: 9, bold: false },
    { text: 'DESK SUMMARY', size: 11, bold: true },
    {
      text: `Total: ${summary?.total_trades || 0}  |  Open: ${summary?.open_positions_count || 0}  |  Holding: ${summary?.holding_positions_count || 0}  |  Closed: ${summary?.closed_trades || 0}`,
      size: 9,
      bold: false,
    },
    {
      text: `MCX: ${summary?.mcx_trades || 0}  |  NFO F&O: ${summary?.fno_trades || 0}  |  Realized P&L: Rs.${Math.round(Number(summary?.total_realized_pnl || 0)).toLocaleString('en-IN')}`,
      size: 9,
      bold: false,
    },
    { text: '--------------------------------------------------------------------------', size: 9, bold: false },
    { text: `${label.toUpperCase()} (${trades.length} RECORDS)`, size: 11, bold: true },
    { text: 'CLIENT        SYMBOL             SIDE  QTY    ENTRY     LTP/EXIT   PNL(Rs)', size: 8, bold: true },
  ];

  if (trades.length === 0) {
    lines.push({ text: 'No trade records found for this view.', size: 9, bold: false });
  } else {
    trades.forEach((t) => {
      const client = String(t.client_code || t.client_name || `#${t.user_id || '-'}`).slice(0, 12).padEnd(13, ' ');
      const sym = String(t.symbol || t.instrument_name || '-').slice(0, 17).padEnd(18, ' ');
      const side = String(t.side || t.trade_type || '-').slice(0, 4).padEnd(5, ' ');
      const qty = String(t.quantity ?? '-').slice(0, 5).padEnd(6, ' ');
      const entry = String(Number(t.entry_price || 0).toFixed(2)).slice(0, 8).padEnd(9, ' ');
      const exitOrLtp = String(Number(t.status === 'CLOSED' ? (t.exit_price ?? t.current_ltp ?? 0) : (t.current_ltp ?? t.entry_price ?? 0)).toFixed(2)).slice(0, 9).padEnd(10, ' ');
      const pnlVal = Math.round(Number(t.realized_pnl ?? t.unrealized_pnl ?? t.pnl ?? 0));
      const pnl = `${pnlVal >= 0 ? '+' : ''}${pnlVal}`;
      lines.push({
        text: `${client} ${sym} ${side} ${qty} ${entry} ${exitOrLtp} ${pnl}`,
        size: 8,
        bold: false,
      });
    });
  }

  buildAndDownloadPdf(lines, `growsmart-${activeTab}-report-${today}.pdf`);
}
