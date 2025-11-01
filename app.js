// TradingView chart handling
(function initChart() {
  const input = document.getElementById('stock-search');
  const button = document.getElementById('stock-search-btn');
  const containerId = 'tv-chart-stocks';
  const HISTORY_KEY = 'searchHistory.valid.v1';
  const INPUT_HISTORY_KEY = 'searchHistory.input.v1';
  const NYSE_TICKERS = new Set(['LLY','JPM','V','WMT','UNH','XOM']);
  const suggestionsEl = document.getElementById('stock-suggestions');

  function normalizeSymbol(raw) {
    if (!raw) return 'NASDAQ:NVDA';
    const symbol = String(raw).trim().toUpperCase();
    if (!symbol) return 'NASDAQ:NVDA';
    if (symbol.includes(':')) return symbol;
    const prefix = NYSE_TICKERS.has(symbol) ? 'NYSE' : 'NASDAQ';
    return `${prefix}:${symbol}`;
  }

  function renderChart(symbol) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    // tv.js must be loaded
    if (typeof TradingView === 'undefined') {
      container.innerHTML = '<div style="padding:16px;">차트를 불러오는 중입니다... 잠시 후 다시 시도해주세요.</div>';
      return;
    }
    // eslint-disable-next-line no-new
    new TradingView.widget({
      container_id: containerId,
      symbol: symbol,
      interval: 'D',
      theme: 'dark',
      autosize: true,
      hide_top_toolbar: false,
      hide_legend: false,
      allow_symbol_change: true,
      locale: 'kr',
    });
  }

  async function validateSymbol(baseSym) {
    if (!baseSym) return false;
    // 1) Try quote endpoint
    const quoteUrl = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(baseSym)}`;
    try {
      const res = await fetch(quoteUrl, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const result = (data.quoteResponse?.result || []);
        if (result.length > 0 && String(result[0].symbol || '').toUpperCase() === baseSym.toUpperCase()) {
          return true;
        }
      }
    } catch {}

    // 2) Fallback: Yahoo search API exact match
    try {
      const searchUrl = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(baseSym)}&quotesCount=5&newsCount=0`;
      const res2 = await fetch(searchUrl, { cache: 'no-store' });
      if (!res2.ok) return false;
      const data2 = await res2.json();
      const quotes = data2.quotes || data2.quotes || [];
      const found = (quotes || []).some((q) => String(q.symbol || '').toUpperCase() === baseSym.toUpperCase());
      return found;
    } catch {
      return false;
    }
  }

  async function handleSubmit() {
    const raw = (input.value || '').trim();
    const sym = normalizeSymbol(raw);
    const base = extractBaseSymbol(sym);
    // Always record searches per latest requirement
    saveHistory(base);
    renderSearchHistory();
    renderRecentSearches();
    renderChart(sym);
  }

  if (button) button.addEventListener('click', () => { handleSubmit(); });
  if (input) input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!suggestionsEl || !suggestionsEl.classList.contains('show')) return;
      e.preventDefault();
      moveActiveSuggestion(e.key === 'ArrowDown' ? 1 : -1);
    }
    if (e.key === 'Escape') {
      hideSuggestions();
    }
  });
  if (input) input.addEventListener('input', debounce(renderSuggestions, 180));
  document.addEventListener('click', (e) => {
    if (!suggestionsEl) return;
    if (!suggestionsEl.contains(e.target) && e.target !== input) hideSuggestions();
  });

  // initial chart
  renderChart(normalizeSymbol(input && input.value ? input.value : 'NVDA'));
  renderSearchHistory();
  renderRecentSearches();

  function extractBaseSymbol(sym) {
    const s = String(sym).toUpperCase();
    if (s.includes(':')) return s.split(':')[1];
    return s;
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function loadInputHistory() {
    try {
      const raw = localStorage.getItem(INPUT_HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function saveHistory(baseSym) {
    if (!baseSym) return;
    const arr = loadHistory();
    const filtered = arr.filter((v) => v !== baseSym);
    filtered.unshift(baseSym);
    const trimmed = filtered.slice(0, 10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  }

  function removeHistory(baseSym) {
    const arr = loadHistory().filter((v) => v !== baseSym);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));
  }

  function saveInputHistory(rawSym) {
    if (!rawSym) return;
    const arr = loadInputHistory();
    const filtered = arr.filter((v) => v !== rawSym);
    filtered.unshift(rawSym);
    const trimmed = filtered.slice(0, 10);
    localStorage.setItem(INPUT_HISTORY_KEY, JSON.stringify(trimmed));
  }

  function removeInputHistory(rawSym) {
    const arr = loadInputHistory().filter((v) => v !== rawSym);
    localStorage.setItem(INPUT_HISTORY_KEY, JSON.stringify(arr));
  }

  function renderSearchHistory() {
    const wrap = document.getElementById('search-history');
    if (!wrap) return;
    const arr = loadHistory();
    wrap.innerHTML = '';
    arr.forEach((s) => {
      const el = document.createElement('span');
      el.className = 'chip';
      el.innerHTML = `<span class="sym" role="link" title="보기">${s}</span><span class="close" aria-label="삭제" data-sym="${s}">×</span>`;
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('close')) return;
        if (e.target.classList.contains('sym')) {
          input.value = s;
          handleSubmit();
        }
      });
      wrap.appendChild(el);
    });
    wrap.querySelectorAll('.close').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const sym = e.currentTarget.getAttribute('data-sym');
        removeHistory(sym);
        renderSearchHistory();
        renderRecentSearches();
        e.stopPropagation();
      });
    });
  }

  async function fetchQuotes(symbols) {
    if (!symbols.length) return {};
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbols.join(','))}`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      const out = {};
      (data.quoteResponse?.result || []).forEach((q) => {
        out[String(q.symbol).toUpperCase()] = {
          price: q.regularMarketPrice,
          changePct: q.regularMarketChangePercent,
        };
      });
      return out;
    } catch {
      return {};
    }
  }

  async function renderRecentSearches() {
    const list = document.getElementById('recent-searches-list');
    if (!list) return;
    const arr = loadHistory();
    list.innerHTML = '';
    const top = arr.slice(0, 10);
    const quotes = await fetchQuotes(top);
    top.forEach((s) => {
      const q = quotes[s.toUpperCase()];
      const pct = typeof q?.changePct === 'number' ? `${q.changePct.toFixed(2)}%` : '';
      const color = (q?.changePct || 0) >= 0 ? 'var(--green)' : 'var(--red)';
      const li = document.createElement('li');
      li.className = 'stock-row';
      li.innerHTML = `
        <div class="stock-symbol">${s}</div>
        <div class="stock-change" style="color:${color};">${pct}</div>
        <div style="display:flex; gap:6px; align-items:center;">
          <button class="btn view" data-sym="${s}">보기</button>
          <span class="close" data-sym="${s}" title="삭제" style="cursor:pointer; padding:0 6px;">×</span>
        </div>
      `;
      li.querySelector('.view').addEventListener('click', () => {
        input.value = s;
        handleSubmit();
      });
      li.querySelector('.close').addEventListener('click', () => {
        removeHistory(s);
        renderRecentSearches();
        renderSearchHistory();
      });
      list.appendChild(li);
    });
  }

  // ---------- Autocomplete (Suggestions) ----------
  function debounce(fn, ms) {
    let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function showSuggestions() { if (suggestionsEl) suggestionsEl.classList.add('show'); }
  function hideSuggestions() { if (suggestionsEl) suggestionsEl.classList.remove('show'); }
  function clearSuggestions() { if (suggestionsEl) suggestionsEl.innerHTML = ''; }

  function getLocalCandidates(prefix) {
    const p = String(prefix || '').toUpperCase();
    const pool = new Set(loadHistory());
    ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','LLY','JPM'].forEach(s => pool.add(s));
    return Array.from(pool).filter(s => s.startsWith(p)).slice(0, 8);
  }

  async function fetchRemoteCandidates(prefix) {
    const q = String(prefix || '').toUpperCase();
    if (!q || q.length < 1) return [];
    try {
      const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      const quotes = data?.quotes || [];
      return quotes
        .map(q => ({ symbol: String(q.symbol || '').toUpperCase(), exch: q.exchange || '' }))
        .filter(x => x.symbol)
        .slice(0, 8);
    } catch { return []; }
  }

  let activeIdx = -1;
  function moveActiveSuggestion(delta) {
    if (!suggestionsEl) return;
    const items = Array.from(suggestionsEl.querySelectorAll('.suggestion-item'));
    if (!items.length) return;
    activeIdx = (activeIdx + delta + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
  }

  function pickActiveSuggestion() {
    if (!suggestionsEl) return false;
    const el = suggestionsEl.querySelector('.suggestion-item.active');
    if (!el) return false;
    const sym = el.getAttribute('data-symbol');
    if (!sym) return false;
    input.value = sym;
    hideSuggestions();
    handleSubmit();
    return true;
  }

  if (input) input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && suggestionsEl && suggestionsEl.classList.contains('show')) {
      if (pickActiveSuggestion()) {
        e.preventDefault();
      }
    }
  });

  async function renderSuggestions() {
    if (!suggestionsEl) return;
    const query = input.value.trim();
    if (!query) { hideSuggestions(); clearSuggestions(); return; }
    clearSuggestions();
    const local = getLocalCandidates(query).map(s => ({ symbol: s, exch: NYSE_TICKERS.has(s) ? 'NYSE' : 'NASDAQ' }));
    const remote = await fetchRemoteCandidates(query);
    const merged = [];
    const seen = new Set();
    [...local, ...remote].forEach(it => {
      if (!it.symbol || seen.has(it.symbol)) return;
      seen.add(it.symbol); merged.push(it);
    });
    if (!merged.length) { hideSuggestions(); return; }
    merged.slice(0, 8).forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'suggestion-item';
      row.setAttribute('role', 'option');
      row.setAttribute('data-symbol', it.symbol);
      row.innerHTML = `<div class="suggestion-symbol">${it.symbol}</div><div class="suggestion-exchange">${it.exch || ''}</div>`;
      row.addEventListener('mouseenter', () => { activeIdx = i; highlightActive(); });
      row.addEventListener('click', () => {
        input.value = it.symbol;
        hideSuggestions();
        handleSubmit();
      });
      suggestionsEl.appendChild(row);
    });
    activeIdx = -1;
    showSuggestions();
  }

  function highlightActive() {
    if (!suggestionsEl) return;
    const items = Array.from(suggestionsEl.querySelectorAll('.suggestion-item'));
    items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
  }
})();

// Simple portfolio table with localStorage persistence
(function initPortfolio() {
  const STORAGE_KEY = 'portfolioItems.v1';
  const symbolEl = document.getElementById('pf-symbol');
  const sharesEl = document.getElementById('pf-shares');
  const avgEl = document.getElementById('pf-avg');
  const addBtn = document.getElementById('pf-add');
  const bodyEl = document.getElementById('portfolio-body');
  const totalSharesEl = document.getElementById('pf-total-shares');
  const totalPlEl = document.getElementById('pf-total-pl');
  const totalReturnEl = document.getElementById('pf-total-return');

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveItems(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  function formatMoney(n) {
    const num = Number(n) || 0;
    return num.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
  }

  function calc(item) {
    const shares = Number(item.shares) || 0;
    const avg = Number(item.avg) || 0;
    const current = Number(item.current ?? item.avg) || 0; // default current = avg if not set
    const marketValue = shares * current;
    const cost = shares * avg;
    const pl = marketValue - cost;
    const ret = cost > 0 ? (pl / cost) * 100 : 0;
    return { shares, avg, current, marketValue, cost, pl, ret };
  }

  function render() {
    const items = loadItems();
    if (!bodyEl) return;
    bodyEl.innerHTML = '';
    let totalShares = 0;
    let totalCost = 0;
    let totalValue = 0;

    items.forEach((item, idx) => {
      const { shares, avg, current, pl, ret, marketValue, cost } = calc(item);
      totalShares += shares;
      totalCost += cost;
      totalValue += marketValue;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="padding:8px;">${item.symbol}</td>
        <td style="padding:8px; text-align:right;">${shares}</td>
        <td style="padding:8px; text-align:right;">${formatMoney(avg)}</td>
        <td style="padding:8px; text-align:right;">
          <input type="number" step="0.01" value="${current}" data-idx="${idx}" class="pf-current" style="width:110px; padding:6px 8px; border-radius:8px; border:1px solid var(--border); background:#0e1627; color:var(--text);" />
        </td>
        <td style="padding:8px; text-align:right; color:${ret >= 0 ? 'var(--green)' : 'var(--red)'};">${ret.toFixed(2)}%</td>
        <td style="padding:8px; text-align:right; color:${pl >= 0 ? 'var(--green)' : 'var(--red)'};">${formatMoney(pl)}</td>
        <td style="padding:8px; text-align:center;">
          <button data-idx="${idx}" class="btn pf-remove">삭제</button>
        </td>`;
      bodyEl.appendChild(tr);
    });

    if (totalSharesEl) totalSharesEl.textContent = String(totalShares);
    const totalPl = totalValue - totalCost;
    const totalRet = totalCost > 0 ? (totalPl / totalCost) * 100 : 0;
    if (totalPlEl) totalPlEl.textContent = formatMoney(totalPl);
    if (totalReturnEl) totalReturnEl.textContent = totalCost > 0 ? `${totalRet.toFixed(2)}%` : '-';

    // bind remove buttons and current price inputs
    bodyEl.querySelectorAll('.pf-remove').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number(e.currentTarget.getAttribute('data-idx'));
        const items = loadItems();
        items.splice(idx, 1);
        saveItems(items);
        render();
      });
    });

    bodyEl.querySelectorAll('.pf-current').forEach((input) => {
      input.addEventListener('change', (e) => {
        const idx = Number(e.currentTarget.getAttribute('data-idx'));
        const val = Number(e.currentTarget.value);
        const items = loadItems();
        if (items[idx]) items[idx].current = val;
        saveItems(items);
        render();
      });
    });
  }

  function addItem() {
    const symbol = (symbolEl?.value || '').trim().toUpperCase();
    const shares = Number(sharesEl?.value || 0);
    const avg = Number(avgEl?.value || 0);
    if (!symbol || shares <= 0 || avg <= 0) {
      return;
    }
    const items = loadItems();
    items.push({ symbol, shares, avg, current: avg });
    saveItems(items);
    symbolEl.value = '';
    sharesEl.value = '';
    avgEl.value = '';
    render();
  }

  if (addBtn) addBtn.addEventListener('click', (e) => { e.preventDefault(); addItem(); });
  [symbolEl, sharesEl, avgEl].forEach((el) => {
    if (!el) return;
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addItem(); }
    });
  });

  render();
})();

// Indices ticker tape
(function initIndicesTape() {
  const container = document.getElementById('indices-tape');
  if (!container) return;
  // Clear previous if any
  container.innerHTML = '';
  const script = document.createElement('script');
  script.type = 'text/javascript';
  script.async = true;
  script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
  script.innerHTML = JSON.stringify({
    symbols: [
      { proName: 'FOREXCOM:SPXUSD', title: 'S&P 500' },
      { proName: 'NASDAQ:NDX', title: 'Nasdaq 100' },
      { proName: 'FX_IDC:USDKRW', title: 'USD/KRW' },
      { proName: 'OANDA:XAUUSD', title: 'Gold' },
      { proName: 'BINANCE:BTCUSDT', title: 'BTCUSDT' },
    ],
    showSymbolLogo: true,
    isTransparent: true,
    displayMode: 'adaptive',
    colorTheme: 'dark',
    locale: 'kr',
  });
  container.appendChild(script);
})();

// Tabs behavior
(function initTabs() {
  const buttons = Array.from(document.querySelectorAll('.tab-btn'));
  const panels = Array.from(document.querySelectorAll('.tab-panel'));
  function activate(id) {
    buttons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === id));
    panels.forEach((p) => p.classList.toggle('active', p.id === id));
  }
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-tab');
      activate(id);
      // reflow chart when switching back to charts tab
      if (id === 'tab-charts') {
        const input = document.getElementById('stock-search');
        const val = input && input.value ? input.value : 'NVDA';
        const symbol = (String(val).includes(':') ? val : `NASDAQ:${String(val).toUpperCase()}`);
        // small timeout to ensure container is visible
        setTimeout(() => {
          const container = document.getElementById('tv-chart-stocks');
          if (container && typeof TradingView !== 'undefined') {
            container.innerHTML = '';
            // eslint-disable-next-line no-new
            new TradingView.widget({ container_id: 'tv-chart-stocks', symbol, interval: 'D', theme: 'dark', autosize: true, locale: 'kr' });
          }
        }, 50);
      }
    });
  });

  // Default tab data
  const DEFAULT_SYMBOLS = ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','LLY','JPM'];
  const NYSE_TICKERS = new Set(['LLY','JPM','V','WMT','UNH','XOM']);

  async function fetchQuotes(symbols) {
    if (!symbols.length) return {};
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbols.join(','))}`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      const out = {};
      (data.quoteResponse?.result || []).forEach((q) => {
        out[String(q.symbol).toUpperCase()] = {
          price: q.regularMarketPrice,
          changePct: q.regularMarketChangePercent,
        };
      });
      return out;
    } catch { return {}; }
  }

  async function renderDefaultList() {
    const list = document.getElementById('default-stocks-list');
    if (!list) return;
    list.innerHTML = '';
    const quotes = await fetchQuotes(DEFAULT_SYMBOLS);
    DEFAULT_SYMBOLS.forEach((s) => {
      const q = quotes[s];
      const pct = typeof q?.changePct === 'number' ? `${q.changePct.toFixed(2)}%` : '';
      const color = (q?.changePct || 0) >= 0 ? 'var(--green)' : 'var(--red)';
      const priceStr = typeof q?.price === 'number' ? q.price.toFixed(2) : '';
      const li = document.createElement('li');
      li.className = 'stock-row';
      li.innerHTML = `
        <div class="stock-symbol">${s}</div>
        <div class="stock-change" style="color:${color};">${pct}</div>
        <div style="display:flex; gap:6px; align-items:center;">
          <div class="stock-price">${priceStr}</div>
          <button class="btn view" data-sym="${s}">보기</button>
        </div>
      `;
      li.querySelector('.view').addEventListener('click', () => {
        const inputEl = document.getElementById('stock-search');
        if (inputEl) inputEl.value = s;
        // submit with validation & chart render
        const sym = (String(s).includes(':') ? s : `${NYSE_TICKERS.has(s) ? 'NYSE' : 'NASDAQ'}:${s}`);
        // reuse existing handlers
        (async () => {
          const ok = await (async (baseSym) => {
            if (!baseSym) return false;
            const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(baseSym)}`;
            try {
              const res = await fetch(url, { cache: 'no-store' });
              if (!res.ok) return false;
              const data = await res.json();
              const result = (data.quoteResponse?.result || []);
              return result.length > 0 && String(result[0].symbol || '').toUpperCase() === baseSym.toUpperCase();
            } catch { return false; }
          })(s);
          if (ok) {
            // save valid recent and render lists
            const arr = (function(){ try{ return JSON.parse(localStorage.getItem('searchHistory.valid.v1')||'[]'); }catch{return [];} })();
            const filtered = arr.filter((v) => v !== s);
            filtered.unshift(s);
            localStorage.setItem('searchHistory.valid.v1', JSON.stringify(filtered.slice(0,10)));
            const listEl = document.getElementById('recent-searches-list');
            if (listEl) listEl.innerHTML = '';
          }
          const container = document.getElementById('tv-chart-stocks');
          if (container && typeof TradingView !== 'undefined') {
            container.innerHTML = '';
            // eslint-disable-next-line no-new
            new TradingView.widget({ container_id: 'tv-chart-stocks', symbol: sym, interval: 'D', theme: 'dark', autosize: true, locale: 'kr' });
          }
        })();
      });
      list.appendChild(li);
    });
  }

  // Prime default list on load and when entering charts tab
  renderDefaultList();
})();

// Mini-tabs behavior (최근/기본) and height sync with portfolio
(function initRightPanel() {
  const btns = Array.from(document.querySelectorAll('.mini-tab-btn'));
  const recentList = document.getElementById('recent-searches-list');
  const defaultList = document.getElementById('default-stocks-list');
  function activateMini(id) {
    btns.forEach((b) => {
      const on = b.getAttribute('data-mini-tab') === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (recentList && defaultList) {
      if (id === 'recent') {
        recentList.hidden = false; recentList.classList.add('active');
        defaultList.hidden = true; defaultList.classList.remove('active');
      } else {
        defaultList.hidden = false; defaultList.classList.add('active');
        recentList.hidden = true; recentList.classList.remove('active');
      }
    }
  }
  btns.forEach((b) => b.addEventListener('click', () => activateMini(b.getAttribute('data-mini-tab'))));
  activateMini('recent');

  function syncHeight() {
    const rightCard = document.getElementById('right-stocks-card');
    const portfolioCard = document.getElementById('portfolio-heading')?.closest('section');
    if (!(rightCard && portfolioCard)) return;
    rightCard.style.minHeight = `${portfolioCard.offsetHeight}px`;
  }
  window.addEventListener('resize', syncHeight);
  setTimeout(syncHeight, 100);
})();

// Theme switching
(function initTheme() {
  const modeSelect = document.getElementById('theme-mode');
  const customBtn = document.getElementById('theme-custom-btn');
  const dialog = document.getElementById('theme-dialog');
  const inpBg = document.getElementById('color-bg');
  const inpCard = document.getElementById('color-card');
  const inpText = document.getElementById('color-text');
  const inpPrimary = document.getElementById('color-primary');
  const preview = document.getElementById('theme-preview');
  const applyBtn = document.getElementById('theme-apply');
  const cancelBtn = document.getElementById('theme-cancel');

  const STORAGE_MODE = 'theme.mode';
  const STORAGE_CUSTOM = 'theme.custom';

  function setRootVars(vars) {
    const root = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => {
      root.style.setProperty(k, v);
    });
  }

  function applyMode(mode, custom) {
    const body = document.body;
    body.classList.remove('theme-dark', 'theme-light', 'theme-custom');
    if (mode === 'light') {
      body.classList.add('theme-light');
      setRootVars({});
    } else if (mode === 'custom') {
      body.classList.add('theme-custom');
      if (custom) setRootVars(custom);
    } else {
      body.classList.add('theme-dark');
      setRootVars({});
    }
  }

  function load() {
    const mode = localStorage.getItem(STORAGE_MODE) || 'dark';
    let custom = null;
    try { custom = JSON.parse(localStorage.getItem(STORAGE_CUSTOM) || 'null'); } catch {}
    if (modeSelect) modeSelect.value = mode;
    applyMode(mode, custom);
  }

  function save(mode, custom) {
    localStorage.setItem(STORAGE_MODE, mode);
    if (custom) localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(custom));
  }

  function updatePreview() {
    if (!preview) return;
    preview.style.setProperty('--bg', inpBg.value);
    preview.style.setProperty('--card', inpCard.value);
    preview.style.setProperty('--text', inpText.value);
    preview.style.setProperty('--primary', inpPrimary.value);
    preview.style.setProperty('--border', inpCard.value + '80');
  }

  if (modeSelect) modeSelect.addEventListener('change', () => {
    const mode = modeSelect.value;
    if (mode === 'custom') {
      // open dialog for custom when switching
      if (dialog && typeof dialog.showModal === 'function') {
        updatePreview();
        dialog.showModal();
      }
    } else {
      save(mode);
      applyMode(mode);
    }
  });

  if (customBtn) customBtn.addEventListener('click', () => {
    if (!dialog || typeof dialog.showModal !== 'function') return;
    if (modeSelect) modeSelect.value = 'custom';
    updatePreview();
    dialog.showModal();
  });

  [inpBg, inpCard, inpText, inpPrimary].forEach((el) => {
    if (!el) return;
    el.addEventListener('input', updatePreview);
  });

  if (applyBtn) applyBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const custom = {
      '--bg': inpBg.value,
      '--card': inpCard.value,
      '--text': inpText.value,
      '--primary': inpPrimary.value,
    };
    save('custom', custom);
    applyMode('custom', custom);
    if (dialog) dialog.close();
  });

  if (cancelBtn) cancelBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (dialog) dialog.close();
    // revert select to current stored mode
    if (modeSelect) modeSelect.value = localStorage.getItem(STORAGE_MODE) || 'dark';
  });

  load();
})();

// (할 일/일정 관련) 기능 없음

document.addEventListener('DOMContentLoaded', function () {
  // tasks 관련 DOM
  const TASKS_KEY = 'tasks.v1';
  const form = document.getElementById('task-form');
  const titleEl = document.getElementById('title');
  const descEl = document.getElementById('description');
  const dateEl = document.getElementById('date');
  const timeEl = document.getElementById('time');
  const priorityEl = document.getElementById('priority');
  const taskListEl = document.getElementById('task-list');
  const emptyStateEl = document.getElementById('empty-state');
  // 필터
  const filterQueryEl = document.getElementById('filter-query');
  const filterStartEl = document.getElementById('filter-start');
  const filterEndEl = document.getElementById('filter-end');
  const sortByEl = document.getElementById('sort-by');
  // 삭제 모달
  const deleteModal = document.getElementById('delete-modal');
  const deleteYesBtn = document.getElementById('delete-yes');
  const deleteNoBtn = document.getElementById('delete-no');
  // 수정 관리
  let editingTaskId = null;
  let pendingDeleteId = null;

  function loadTasks() {
    try {
      const raw = localStorage.getItem(TASKS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }
  function saveTasks(tasks) {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  }

  function openDeleteModal(taskId) {
    pendingDeleteId = taskId;
    deleteModal.hidden = false;
  }
  function closeDeleteModal() {
    pendingDeleteId = null;
    deleteModal.hidden = true;
  }

  function renderTasks() {
    let tasks = loadTasks();
    // 필터: 제목/내용, 기간, 정렬
    const q = (filterQueryEl?.value || '').trim().toLowerCase();
    const start = filterStartEl?.value;
    const end = filterEndEl?.value;
    const sortBy = sortByEl?.value;
    if (q) tasks = tasks.filter(t => (t.title||'').toLowerCase().includes(q) || (t.description||'').toLowerCase().includes(q));
    if (start) tasks = tasks.filter(t => t.date >= start);
    if (end) tasks = tasks.filter(t => t.date <= end);
    // 정렬
    if (sortBy === 'date-asc')
      tasks.sort((a,b)=>(a.date+b.time).localeCompare(b.date+a.time));
    else if (sortBy === 'date-desc')
      tasks.sort((a,b)=>(b.date+a.time).localeCompare(a.date+b.time));
    else if (sortBy && sortBy.includes('priority')) {
      const pr = {high:2, medium:1, low:0};
      if (sortBy==='priority-desc')
        tasks.sort((a,b)=>(pr[b.priority]||0)-(pr[a.priority]||0));
      else
        tasks.sort((a,b)=>(pr[a.priority]||0)-(pr[b.priority]||0));
    }
    taskListEl.innerHTML = '';
    if (!tasks.length) { emptyStateEl.hidden = false; return; }
    emptyStateEl.hidden = true;
    tasks.forEach(task => {
      const li = document.createElement('li');
      li.className = 'task-item' + (editingTaskId === task.id ? ' editing' : '');
      // 수정모드
      if (editingTaskId === task.id) {
        const titleInput = document.createElement('input');
        titleInput.type = 'text'; titleInput.value = task.title; titleInput.placeholder = '제목';
        const descInput = document.createElement('input');
        descInput.type = 'text'; descInput.value = task.description||''; descInput.placeholder = '내용';
        const dateInput = document.createElement('input');
        dateInput.type = 'date'; dateInput.value = task.date||'';
        const prioritySelect = document.createElement('select');
        [{v:'high',t:'높음'},{v:'medium',t:'보통'},{v:'low',t:'낮음'}].forEach(opt=>{
          const o = document.createElement('option'); o.value=opt.v; o.text=opt.t; if(task.priority===opt.v) o.selected=true; prioritySelect.appendChild(o);
        });
        const saveBtn = document.createElement('button'); saveBtn.className='btn-task'; saveBtn.innerText='저장';
        saveBtn.onclick = () => {
          const vt = titleInput.value.trim();
          const vd = descInput.value.trim();
          const vdte = dateInput.value.trim();
          const vp = prioritySelect.value;
          if (!vt || !vdte) { alert('제목, 날짜는 필수입니다!'); return; }
          // 수정 반영
          const allTasks = loadTasks().map(t => t.id === task.id ? { ...t, title: vt, description: vd, date: vdte, priority: vp } : t);
          saveTasks(allTasks); editingTaskId = null; renderTasks();
        };
        const cancelBtn = document.createElement('button'); cancelBtn.className='btn-task'; cancelBtn.innerText='취소';
        cancelBtn.onclick = () => { editingTaskId = null; renderTasks(); };
        li.append(titleInput, descInput, dateInput, prioritySelect, saveBtn, cancelBtn);
      } else {
        // 평소 목록 모드
        const contentDiv = document.createElement('div');
        contentDiv.className = 'task-content';
        contentDiv.innerHTML = `<div class="task-title">${task.title}</div><div class="task-desc">${task.description||''}</div>`;
        // 오른쪽 info (날짜, 알람시간, 우선순위 dot)
        const infoDiv = document.createElement('div');
        infoDiv.className = 'task-info';
        const dateSpan = document.createElement('span');
        dateSpan.className = 'task-date'; dateSpan.innerText = task.date||'';
        // 알람시간(있을 때만)
        const timeSpan = document.createElement('span');
        timeSpan.className = 'task-alarm-time';
        if (task.time) {
          timeSpan.innerText = task.time;
        }
        const priDot = document.createElement('span');
        priDot.className = `task-priority dot priority-${task.priority}-dot`;
        priDot.setAttribute('aria-label','우선순위: '+(task.priority==='high'?'높음':task.priority==='medium'?'보통':'낮음'));
        priDot.innerText = '●';
        infoDiv.append(dateSpan);
        if (task.time) infoDiv.append(timeSpan);
        infoDiv.append(priDot);
        // 오른쪽 actions (수정/삭제)
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'task-actions';
        const editBtn = document.createElement('button');
        editBtn.className = 'btn-task'; editBtn.innerText = '수정';
        editBtn.onclick = () => { editingTaskId = task.id; renderTasks(); };
        const delBtn = document.createElement('button');
        delBtn.className = 'btn-task'; delBtn.innerText = '삭제';
        delBtn.onclick = () => { if (!editingTaskId) openDeleteModal(task.id); };
        actionsDiv.appendChild(editBtn); actionsDiv.appendChild(delBtn);
        li.appendChild(contentDiv);
        li.appendChild(infoDiv);
        li.appendChild(actionsDiv);
      }
      taskListEl.appendChild(li);
    });
  }

  function removeTask(id) {
    const tasks = loadTasks().filter(t => t.id !== id);
    saveTasks(tasks);
    renderTasks();
  }

  function addTask(e) {
    e.preventDefault();
    const title = (titleEl.value||'').trim();
    const description = descEl.value||'';
    const date = dateEl.value||'';
    const time = timeEl.value||'';
    const priority = priorityEl.value||'medium';
    if (!title || !date) return;
    const tasks = loadTasks();
    tasks.push({id: Date.now().toString(), title, description, date, time, priority, status:'incomplete'});
    saveTasks(tasks);
    form.reset();
    renderTasks();
  }

  // 필터 input 변화 시마다
  ['input','change'].forEach(ev=>{
    if(filterQueryEl) filterQueryEl.addEventListener(ev, renderTasks);
    if(filterStartEl) filterStartEl.addEventListener(ev, renderTasks);
    if(filterEndEl) filterEndEl.addEventListener(ev, renderTasks);
    if(sortByEl) sortByEl.addEventListener(ev, renderTasks);
  });
  if (form) form.addEventListener('submit', addTask);
  // 삭제 모달 이벤트
  if (deleteYesBtn) deleteYesBtn.onclick = function() {
    if (pendingDeleteId) removeTask(pendingDeleteId);
    closeDeleteModal();
  };
  if (deleteNoBtn) deleteNoBtn.onclick = function() { closeDeleteModal(); };
  if (deleteModal) deleteModal.addEventListener('click', function(e) {
    if (e.target === deleteModal) closeDeleteModal();
  });

  // ----------- 알림 (토스트) -------------
  const alarmToast = document.getElementById('alarm-toast');
  const alarmTitle = document.getElementById('alarm-title');
  const alarmDesc = document.getElementById('alarm-desc');
  const alarmDatetime = document.getElementById('alarm-datetime');
  const alarmDot = document.getElementById('alarm-priority-dot');
  const alarmOk = document.getElementById('alarm-ok');
  let alarmedIds = [];
  let alarmQueue = [];
  function showAlarmToast(task) {
    alarmDot.className = 'alarm-dot priority-' + task.priority + '-dot';
    alarmDot.textContent = '●';
    alarmTitle.textContent = task.title;
    alarmDesc.textContent = task.description || '';
    alarmDatetime.textContent = (task.date || '') + (task.time ? ' ' + task.time : '');
    alarmToast.hidden = false;
  }
  function hideAlarmToast() {
    alarmToast.hidden = true;
  }
  function checkAndShowAlarm() {
    if (!alarmToast.hidden) return; // 이미 알림창 있으면 대기!
    const now = new Date();
    const tasks = loadTasks();
    // 알람 조건: time 있음, 오늘이거나 과거, 아직 알림 미노출인 일정
    let candidates = tasks.filter(task => {
      if (!task.time || !task.date) return false;
      if (alarmedIds.includes(task.id)) return false;
      // 날짜(YYYY-MM-DD)와 시간(HH:mm) 조합
      const alarmDtStr = task.date + 'T' + task.time;
      const alarmDt = new Date(alarmDtStr);
      return alarmDt <= now;
    });
    if (candidates.length > 0) {
      const next = candidates[0];
      alarmQueue = candidates.slice(1);
      showAlarmToast(next);
      alarmedIds.push(next.id);
    }
  }
  if (alarmOk) alarmOk.onclick = function() {
    hideAlarmToast();
    // 큐에 남은게 있으면 바로 띄움
    checkAndShowAlarm();
  };
  // 30초마다 알람 체크
  setInterval(checkAndShowAlarm, 30000);
  // 첫 랜더 직후 3초 후 한 번 체크
  setTimeout(checkAndShowAlarm, 3000);

  renderTasks();
});


