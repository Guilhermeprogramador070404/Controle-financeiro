import { supabase } from './supabase.js'

let currentPage  = 'dashboard';
let currentType  = 'expense';
let monthlyChart = null;
let categoryChart = null;
let currentUser  = null;
let userCategories = [];
let userTransactions = [];

// Verifica sessão
supabase.auth.getSession().then(async ({ data: { session } }) => {
  if (!session) { window.location.href = '../index.html'; return; }
  currentUser = session.user;
  await loadUserData();
  initApp();
});

async function loadUserData() {
  // Carrega categorias
  const { data: cats } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('name');
  userCategories = cats || [];

  // Carrega transações
  const { data: txs } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('date', { ascending: false });
  userTransactions = txs || [];
}

function initApp() {
  // Preenche info do usuário
  const name = currentUser.user_metadata?.name || currentUser.email.split('@')[0];
  document.getElementById('topbarName').textContent       = name.split(' ')[0];
  document.getElementById('sidebarUserName').textContent  = name;
  document.getElementById('sidebarUserEmail').textContent = currentUser.email;
  document.getElementById('userAvatar').textContent       = name.charAt(0).toUpperCase();
  document.getElementById('txDate').valueAsDate           = new Date();

  fillMonthFilter();
  navigate('dashboard');
}

/* ===== LOGOUT ===== */
window.logout = async function() {
  await supabase.auth.signOut();
  window.location.href = '../index.html';
}

/* ===== NAVIGATION ===== */
window.navigate = function(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
  document.querySelectorAll('.page').forEach(p => {
    p.classList.toggle('active', p.id === `page-${page}`);
  });
  const titles = {
    dashboard:    'Visão Geral',
    transactions: 'Transações',
    categories:   'Categorias',
    budget:       'Orçamento',
  };
  document.getElementById('pageTitle').textContent = titles[page] || '';
  if (page === 'dashboard')    renderDashboard();
  if (page === 'transactions') renderTransactions();
  if (page === 'categories')   renderCategories();
  if (page === 'budget')       renderBudget();
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigate(item.dataset.page);
    if (window.innerWidth < 768) toggleSidebar(false);
  });
});

window.toggleSidebar = function(force) {
  const sidebar = document.getElementById('sidebar');
  if (typeof force === 'boolean') sidebar.classList.toggle('open', force);
  else sidebar.classList.toggle('open');
}

/* ===== MODAL ===== */
window.openModal = function(mode, txId) {
  document.getElementById('editingId').value        = '';
  document.getElementById('txDesc').value           = '';
  document.getElementById('txAmount').value         = '';
  document.getElementById('txNote').value           = '';
  document.getElementById('txDate').valueAsDate     = new Date();
  document.getElementById('modalTitle').textContent = 'Nova Transação';
  setType('expense');
  fillCategorySelect();

  if (mode === 'edit' && txId) {
    const tx = userTransactions.find(t => t.id === txId);
    if (tx) {
      document.getElementById('editingId').value        = txId;
      document.getElementById('txDesc').value           = tx.description;
      document.getElementById('txAmount').value         = tx.amount;
      document.getElementById('txNote').value           = tx.note || '';
      document.getElementById('txDate').value           = tx.date;
      document.getElementById('txCategory').value       = tx.category_id;
      document.getElementById('modalTitle').textContent = 'Editar Transação';
      setType(tx.type);
    }
  }

  document.getElementById('modal').classList.add('open');
  document.getElementById('modalOverlay').classList.add('open');
  document.getElementById('txDesc').focus();
}

window.closeModal = function() {
  document.getElementById('modal').classList.remove('open');
  document.getElementById('modalOverlay').classList.remove('open');
}

window.setType = function(type) {
  currentType = type;
  const incBtn = document.getElementById('typeIncome');
  const expBtn = document.getElementById('typeExpense');
  incBtn.className = `type-btn ${type === 'income'  ? 'active income-type'  : ''}`;
  expBtn.className = `type-btn ${type === 'expense' ? 'active expense-type' : ''}`;
  fillCategorySelect();
}

function fillCategorySelect() {
  const sel = document.getElementById('txCategory');
  sel.innerHTML = userCategories.map(c =>
    `<option value="${c.id}">${c.icon} ${c.name}</option>`
  ).join('');
}

/* ===== SAVE TRANSACTION ===== */
window.saveTransaction = async function() {
  const desc      = document.getElementById('txDesc').value.trim();
  const amount    = parseFloat(document.getElementById('txAmount').value);
  const date      = document.getElementById('txDate').value;
  const categoryId = document.getElementById('txCategory').value;
  const note      = document.getElementById('txNote').value.trim();
  const editId    = document.getElementById('editingId').value;

  if (!desc || isNaN(amount) || amount <= 0 || !date) {
    alert('Preencha todos os campos obrigatórios!');
    return;
  }

  if (editId) {
    await supabase.from('transactions').update({
      description: desc, amount, date, category_id: categoryId, note, type: currentType
    }).eq('id', editId);
  } else {
    await supabase.from('transactions').insert({
      user_id: currentUser.id,
      description: desc, amount, date,
      category_id: categoryId, note,
      type: currentType,
    });
  }

  await loadUserData();
  closeModal();
  renderAll();
}

/* ===== DELETE TRANSACTION ===== */
window.deleteTransaction = async function(id) {
  if (!confirm('Excluir esta transação?')) return;
  await supabase.from('transactions').delete().eq('id', id);
  await loadUserData();
  renderAll();
}

function renderAll() {
  if (currentPage === 'dashboard')    renderDashboard();
  if (currentPage === 'transactions') renderTransactions();
  if (currentPage === 'categories')   renderCategories();
  if (currentPage === 'budget')       renderBudget();
}

/* ===== DASHBOARD ===== */
function renderDashboard() {
  const txs     = userTransactions;
  const income  = txs.filter(t => t.type === 'income').reduce((a, t)  => a + parseFloat(t.amount), 0);
  const expense = txs.filter(t => t.type === 'expense').reduce((a, t) => a + parseFloat(t.amount), 0);
  const balance = income - expense;
  const savings = income > 0 ? Math.round(Math.max(0, (income - expense) / income * 100)) : 0;

  document.getElementById('totalIncome').textContent  = fmt(income);
  document.getElementById('totalExpense').textContent = fmt(expense);
  document.getElementById('totalBalance').textContent = fmt(balance);
  document.getElementById('savingsRate').textContent  = savings + '%';
  document.getElementById('incomeCount').textContent  = txs.filter(t => t.type === 'income').length  + ' transações';
  document.getElementById('expenseCount').textContent = txs.filter(t => t.type === 'expense').length + ' transações';
  document.getElementById('totalBalance').style.color = balance >= 0 ? 'var(--income)' : 'var(--expense)';

  renderRecentTransactions([...txs].slice(0, 5));
  setTimeout(() => {
    renderMonthlyChart(txs);
    renderCategoryChart(txs);
  }, 50);
}

function renderRecentTransactions(txs) {
  const list = document.getElementById('recentList');
  if (!txs.length) {
    list.innerHTML = `<div class="empty-state"><span>💸</span><p>Sem transações ainda. Adicione a primeira!</p></div>`;
    return;
  }
  list.innerHTML = txs.map(tx => buildTxItem(tx)).join('');
}

function buildTxItem(tx) {
  const cat = userCategories.find(c => c.id === tx.category_id) || { icon: '📦', name: 'Outros', color: '#90A4AE' };
  const d   = new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return `
    <div class="tx-item">
      <div class="tx-icon" style="background:${cat.color}22">${cat.icon}</div>
      <div class="tx-info">
        <div class="tx-desc">${tx.description}</div>
        <div class="tx-meta">${cat.name} · ${d}${tx.note ? ' · ' + tx.note : ''}</div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${tx.type}">${tx.type === 'income' ? '+' : '-'} ${fmt(tx.amount)}</div>
        <div class="tx-actions">
          <button class="tx-btn" onclick="openModal('edit','${tx.id}')">Editar</button>
          <button class="tx-btn del" onclick="deleteTransaction('${tx.id}')">Excluir</button>
        </div>
      </div>
    </div>
  `;
}

/* ===== CHARTS ===== */
function destroyChart(chart) {
  if (chart) { try { chart.destroy(); } catch(e) {} }
  return null;
}

function renderMonthlyChart(txs) {
  const ctx = document.getElementById('monthlyChart');
  if (!ctx) return;
  monthlyChart = destroyChart(monthlyChart);

  const months      = getLast6Months();
  const incomeData  = months.map(m => txs.filter(t => t.type === 'income'  && t.date.startsWith(m)).reduce((a, t) => a + parseFloat(t.amount), 0));
  const expenseData = months.map(m => txs.filter(t => t.type === 'expense' && t.date.startsWith(m)).reduce((a, t) => a + parseFloat(t.amount), 0));
  const labels      = months.map(m => {
    const [y, mo] = m.split('-');
    return new Date(y, mo - 1).toLocaleDateString('pt-BR', { month: 'short' });
  });

  monthlyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Receitas',  data: incomeData,  backgroundColor: 'rgba(0,229,160,0.7)',  borderRadius: 6, borderSkipped: false },
        { label: 'Despesas',  data: expenseData, backgroundColor: 'rgba(255,87,87,0.7)',  borderRadius: 6, borderSkipped: false },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${fmt(c.raw)}` } },
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: 'rgba(240,240,248,0.4)', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: 'rgba(240,240,248,0.4)', font: { size: 11 }, callback: v => v >= 1000 ? 'R$' + (v/1000).toFixed(0) + 'k' : 'R$' + v } },
      },
    },
  });
}

function renderCategoryChart(txs) {
  const ctx = document.getElementById('categoryChart');
  if (!ctx) return;
  categoryChart = destroyChart(categoryChart);

  const expenses   = txs.filter(t => t.type === 'expense');
  const byCategory = {};
  expenses.forEach(t => { byCategory[t.category_id] = (byCategory[t.category_id] || 0) + parseFloat(t.amount); });

  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const legend = document.getElementById('categoryLegend');

  if (!sorted.length) {
    legend.innerHTML = '<p style="color:var(--text-subtle);font-size:.8rem;text-align:center;padding:8px 0">Sem despesas ainda</p>';
    return;
  }

  const labels = sorted.map(([id]) => { const c = userCategories.find(x => x.id === id); return c ? c.name : 'Outros'; });
  const data   = sorted.map(([, v]) => v);
  const colors = sorted.map(([id]) => { const c = userCategories.find(x => x.id === id); return c ? c.color : '#90A4AE'; });

  legend.innerHTML = sorted.map(([id, val], i) => `
    <div class="cat-legend-item">
      <div class="cat-legend-label"><div class="cat-dot" style="background:${colors[i]}"></div><span>${labels[i]}</span></div>
      <span class="cat-legend-val">${fmt(val)}</span>
    </div>
  `).join('');

  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#13141F', hoverOffset: 6 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      cutout: '70%',
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt(c.raw)}` } } },
    },
  });
}

/* ===== TRANSACTIONS PAGE ===== */
function renderTransactions() {
  const type  = document.getElementById('filterType')?.value  || '';
  const month = document.getElementById('filterMonth')?.value || '';

  let txs = [...userTransactions];
  if (type)  txs = txs.filter(t => t.type === type);
  if (month) txs = txs.filter(t => t.date.startsWith(month));

  const list = document.getElementById('transactionList');
  if (!txs.length) {
    list.innerHTML = `<div class="empty-state"><span>📋</span><p>Nenhuma transação encontrada.</p></div>`;
    return;
  }
  list.innerHTML = txs.map(tx => buildTxItem(tx)).join('');
}

window.renderTransactions = renderTransactions;

function fillMonthFilter() {
  const sel = document.getElementById('filterMonth');
  if (!sel) return;
  sel.innerHTML = '<option value="">Todos os meses</option>';
  getLast12Months().forEach(m => {
    const [y, mo] = m.split('-');
    const label   = new Date(y, mo - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    sel.innerHTML += `<option value="${m}">${label.charAt(0).toUpperCase() + label.slice(1)}</option>`;
  });
}

/* ===== CATEGORIES PAGE ===== */
function renderCategories() {
  const txs = userTransactions;
  document.getElementById('categoriesGrid').innerHTML = userCategories.map(cat => {
    const catTxs = txs.filter(t => t.category_id === cat.id && t.type === 'expense');
    const total  = catTxs.reduce((a, t) => a + parseFloat(t.amount), 0);
    return `
      <div class="cat-card">
        <div class="cat-emoji">${cat.icon}</div>
        <div class="cat-name" style="color:${cat.color}">${cat.name}</div>
        <div class="cat-amount">${fmt(total)}</div>
        <div class="cat-count">${catTxs.length} transaç${catTxs.length === 1 ? 'ão' : 'ões'}</div>
      </div>
    `;
  }).join('');
}

/* ===== BUDGET PAGE ===== */
function renderBudget() {
  const cats = userCategories.filter(c => !['Salário','Freelance'].includes(c.name));

  const inputList = document.getElementById('budgetInputList');
  if (inputList) {
    inputList.innerHTML = cats.map(cat => `
      <div class="budget-input-row">
        <div class="cat-info">
          <span>${cat.icon}</span>
          <span style="color:${cat.color}">${cat.name}</span>
        </div>
        <input type="number" id="bgt-${cat.id}" placeholder="R$ 0,00" min="0" step="10" oninput="updateBudgetTotal()"/>
      </div>
    `).join('');

    inputList.innerHTML += `
      <div class="budget-total-bar">
        <span class="label">Total orçado:</span>
        <span class="value" id="bgt-total-sum">R$ 0,00</span>
      </div>
    `;

    // Carrega valores salvos
    loadBudgetValues(cats);
  }

  renderBudgetBars(cats);
}

async function loadBudgetValues(cats) {
  const { data: budgets } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', currentUser.id);

  if (budgets) {
    budgets.forEach(b => {
      const input = document.getElementById(`bgt-${b.category_id}`);
      if (input) input.value = b.amount;
    });
  }
  updateBudgetTotal();
}

function renderBudgetBars(cats) {
  const txs   = userTransactions;
  const now   = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthlyExpenses = txs.filter(t => t.type === 'expense' && t.date.startsWith(month));

  supabase.from('budgets').select('*').eq('user_id', currentUser.id).then(({ data: budgets }) => {
    const budgetMap = {};
    if (budgets) budgets.forEach(b => { budgetMap[b.category_id] = parseFloat(b.amount); });

    document.getElementById('budgetList').innerHTML = cats.map(cat => {
      const spent = monthlyExpenses.filter(t => t.category_id === cat.id).reduce((a, t) => a + parseFloat(t.amount), 0);
      const limit = budgetMap[cat.id] || 0;
      const pct   = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
      const over  = limit > 0 && spent > limit;
      const color = over ? 'var(--expense)' : pct > 65 ? '#FFB547' : cat.color;

      return `
        <div class="budget-item" style="${over ? 'border:1px solid rgba(255,87,87,0.3);background:rgba(255,87,87,0.04);border-radius:10px;padding:12px' : ''}">
          <div class="bi-header">
            <div class="bi-label">${cat.icon} <span style="color:${cat.color}">${cat.name}</span></div>
            <div class="bi-amounts">
              <span style="color:${over ? 'var(--expense)' : 'var(--text)'}">${fmt(spent)}</span>
              <span style="color:var(--text-subtle)">/ ${limit > 0 ? fmt(limit) : 'sem limite'}</span>
              ${limit > 0 ? `<span style="color:${color};margin-left:6px;font-size:.75rem;font-weight:700">${pct}%</span>` : ''}
            </div>
          </div>
          <div class="bi-bar"><div class="bi-fill" style="width:${pct}%;background:${color}"></div></div>
          ${over ? `
            <div style="display:flex;align-items:center;gap:6px;margin-top:8px;padding:7px 10px;background:rgba(255,87,87,0.1);border-radius:7px;border:1px solid rgba(255,87,87,0.25)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FF5757" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span style="font-size:.78rem;color:var(--expense);font-weight:500">Limite ultrapassado em ${fmt(spent - limit)}</span>
            </div>
          ` : pct >= 80 ? `
            <div style="display:flex;align-items:center;gap:6px;margin-top:8px;padding:7px 10px;background:rgba(255,183,71,0.1);border-radius:7px;border:1px solid rgba(255,183,71,0.25)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFB547" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span style="font-size:.78rem;color:#FFB547;font-weight:500">Atenção: ${fmt(limit - spent)} restantes</span>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  });
}

window.updateBudgetTotal = function() {
  const cats = userCategories.filter(c => !['Salário','Freelance'].includes(c.name));
  let total = 0;
  cats.forEach(cat => {
    const input = document.getElementById(`bgt-${cat.id}`);
    if (input) total += parseFloat(input.value) || 0;
  });
  const el = document.getElementById('bgt-total-sum');
  if (el) el.textContent = fmt(total);
}

window.saveBudget = async function() {
  const cats = userCategories.filter(c => !['Salário','Freelance'].includes(c.name));

  for (const cat of cats) {
    const input = document.getElementById(`bgt-${cat.id}`);
    const val   = parseFloat(input?.value);

    if (!isNaN(val) && val > 0) {
      await supabase.from('budgets').upsert({
        user_id: currentUser.id,
        category_id: cat.id,
        amount: val,
      }, { onConflict: 'user_id,category_id' });
    } else {
      await supabase.from('budgets').delete()
        .eq('user_id', currentUser.id)
        .eq('category_id', cat.id);
    }
  }

  await loadUserData();
  renderBudget();
  const btn = document.querySelector('.btn-save');
  btn.textContent = '✓ Salvo!';
  setTimeout(() => btn.textContent = 'Salvar Orçamentos', 1500);
}

/* ===== HELPERS ===== */
function fmt(n) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

function getLast6Months() {
  const months = [], now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function getLast12Months() {
  const months = [], now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });