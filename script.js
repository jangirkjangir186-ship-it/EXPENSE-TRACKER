// ═══════════════════════════════════════════
//   Smart Expense Tracker — script.js
// ═══════════════════════════════════════════

// ─── State ────────────────────────────────────────────────────────────────────
let txType = 'income';
let budget = parseFloat(localStorage.getItem('set_budget') || '0');
let transactions = JSON.parse(localStorage.getItem('smarttrack_txs') || '[]');
let chartInstance = null;

// ─── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('txDate').value = today();
  if (budget) document.getElementById('budgetInput').value = budget;
  populateMonthFilter();
  render();
});

function today() {
  return new Date().toISOString().split('T')[0];
}

function save() {
  localStorage.setItem('smarttrack_txs', JSON.stringify(transactions));
  localStorage.setItem('set_budget', budget);
}

// ─── Add Transaction ──────────────────────────────────────────────────────────
function setType(t) {
  txType = t;
  document.getElementById('btnIncome').classList.toggle('active', t === 'income');
  document.getElementById('btnExpense').classList.toggle('active', t === 'expense');
}

function addTransaction() {
  const desc   = document.getElementById('txDesc').value.trim();
  const amount = parseFloat(document.getElementById('txAmount').value);
  const cat    = document.getElementById('txCat').value;
  const date   = document.getElementById('txDate').value;

  if (!desc || !amount || amount <= 0 || !date) {
    document.getElementById('txDesc').style.borderColor   = !desc ? 'var(--red)' : '';
    document.getElementById('txAmount').style.borderColor = (!amount || amount <= 0) ? 'var(--red)' : '';
    return;
  }
  document.getElementById('txDesc').style.borderColor   = '';
  document.getElementById('txAmount').style.borderColor = '';

  transactions.unshift({ id: Date.now(), type: txType, desc, amount, cat, date });
  save();
  populateMonthFilter();
  render();

  // Clear form
  document.getElementById('txDesc').value   = '';
  document.getElementById('txAmount').value = '';
  document.getElementById('txDate').value   = today();
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  save();
  render();
}

function clearAll() {
  if (confirm('Clear all transactions?')) {
    transactions = [];
    save();
    render();
  }
}

function setBudget() {
  const val = parseFloat(document.getElementById('budgetInput').value);
  if (val > 0) { budget = val; save(); render(); }
}

// ─── Filter ───────────────────────────────────────────────────────────────────
function populateMonthFilter() {
  const sel     = document.getElementById('filterMonth');
  const months  = [...new Set(transactions.map(t => t.date.slice(0,7)))].sort().reverse();
  const current = sel.value;
  sel.innerHTML = '<option value="all">All time</option>';
  months.forEach(m => {
    const [y, mo] = m.split('-');
    const label = new Date(y, mo-1).toLocaleDateString('en-IN', {month:'short', year:'numeric'});
    sel.innerHTML += `<option value="${m}"${m===current?' selected':''}>${label}</option>`;
  });
}

function getFiltered() {
  const f = document.getElementById('filterMonth').value;
  if (f === 'all') return transactions;
  return transactions.filter(t => t.date.startsWith(f));
}

// ─── Render ───────────────────────────────────────────────────────────────────
function render() {
  const filtered = getFiltered();

  const income  = filtered.filter(t => t.type==='income').reduce((s,t) => s+t.amount, 0);
  const expense = filtered.filter(t => t.type==='expense').reduce((s,t) => s+t.amount, 0);
  const balance = income - expense;

  const fmt = v => '₹' + v.toLocaleString('en-IN', {maximumFractionDigits:0});

  document.getElementById('totalIncome').textContent  = fmt(income);
  document.getElementById('totalExpense').textContent = fmt(expense);
  document.getElementById('netBalance').textContent   = fmt(balance);
  document.getElementById('incomeCount').textContent  = filtered.filter(t=>t.type==='income').length + ' transactions';
  document.getElementById('expenseCount').textContent = filtered.filter(t=>t.type==='expense').length + ' transactions';
  document.getElementById('savingsRate').textContent  = income > 0
    ? `Savings rate: ${Math.round((balance/income)*100)}%`
    : 'No income recorded';

  // ── Budget ──
  if (budget > 0) {
    const pct = Math.round((expense / budget) * 100);
    document.getElementById('budgetUsed').textContent = pct + '%';
    document.getElementById('budgetLeft').textContent = expense <= budget
      ? `₹${(budget-expense).toLocaleString('en-IN',{maximumFractionDigits:0})} remaining`
      : `Over by ₹${(expense-budget).toLocaleString('en-IN',{maximumFractionDigits:0})}`;
    const bar = document.getElementById('budgetBar');
    bar.style.width      = Math.min(pct, 100) + '%';
    bar.style.background = pct >= 100 ? 'var(--red)' : pct >= 80 ? 'var(--amber)' : 'var(--green)';
    document.getElementById('budgetDetail').textContent =
      `Budget: ₹${budget.toLocaleString('en-IN')} · Spent: ₹${expense.toLocaleString('en-IN')}`;

    // Alert
    const alert = document.getElementById('budgetAlert');
    if (pct >= 100) {
      alert.className = 'budget-alert show';
      alert.querySelector('#alertMsg').textContent = `Budget exceeded! You've spent ${fmt(expense)} out of ${fmt(budget)}.`;
    } else if (pct >= 80) {
      alert.className = 'budget-alert show warn';
      alert.querySelector('#alertMsg').textContent = `Warning: ${pct}% of budget used. Only ${fmt(budget-expense)} left.`;
    } else {
      alert.className = 'budget-alert';
    }
  } else {
    document.getElementById('budgetUsed').textContent      = '—';
    document.getElementById('budgetLeft').textContent      = 'Set a budget below';
    document.getElementById('budgetBar').style.width       = '0';
    document.getElementById('budgetAlert').className       = 'budget-alert';
  }

  renderChart(filtered);
  renderCategories(filtered);
  renderMonthly();
  renderTransactions(filtered);
}

// ─── Chart ────────────────────────────────────────────────────────────────────
function renderChart(filtered) {
  const months = {};
  filtered.forEach(t => {
    const m = t.date.slice(0,7);
    if (!months[m]) months[m] = {income:0, expense:0};
    months[m][t.type] += t.amount;
  });
  const labels   = Object.keys(months).sort();
  const incomes  = labels.map(m => Math.round(months[m].income));
  const expenses = labels.map(m => Math.round(months[m].expense));
  const monthLabels = labels.map(m => {
    const [y,mo] = m.split('-');
    return new Date(y,mo-1).toLocaleDateString('en-IN',{month:'short'});
  });

  if (chartInstance) { chartInstance.destroy(); }
  chartInstance = new Chart(document.getElementById('mainChart'), {
    type: 'bar',
    data: {
      labels: monthLabels.length ? monthLabels : ['No data'],
      datasets: [
        { label:'Income',  data:incomes,  backgroundColor:'rgba(0,230,118,0.7)', borderRadius:4, barPercentage:0.6 },
        { label:'Expense', data:expenses, backgroundColor:'rgba(255,82,82,0.7)',  borderRadius:4, barPercentage:0.6 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display:true, labels:{ color:'#888', boxWidth:10, font:{size:11} } } },
      scales: {
        x: { grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#666',font:{size:11}} },
        y: { grid:{color:'rgba(255,255,255,0.04)'}, ticks:{color:'#666',font:{size:11}, callback: v => '₹'+v.toLocaleString('en-IN')} }
      }
    }
  });
}

// ─── Categories ───────────────────────────────────────────────────────────────
function renderCategories(filtered) {
  const expenses  = filtered.filter(t => t.type==='expense');
  const cats      = {};
  expenses.forEach(t => { cats[t.cat] = (cats[t.cat]||0) + t.amount; });
  const total     = Object.values(cats).reduce((s,v)=>s+v,0);
  const sorted    = Object.entries(cats).sort((a,b)=>b[1]-a[1]);
  const catColors = ['#b388ff','#00e676','#ff5252','#ffab40','#40c4ff','#ea80fc','#69f0ae','#ff6e40'];

  const el = document.getElementById('catList');
  if (!sorted.length) { el.innerHTML = '<div class="empty-state">No expense data</div>'; return; }
  el.innerHTML = sorted.map(([name, val], i) => `
    <div class="cat-row">
      <div class="cat-name">${name}</div>
      <div class="cat-bar-track">
        <div class="cat-bar-fill" style="width:${total?Math.round((val/total)*100):0}%;background:${catColors[i%catColors.length]}"></div>
      </div>
      <div class="cat-val">₹${val.toLocaleString('en-IN',{maximumFractionDigits:0})}</div>
    </div>`).join('');
}

// ─── Monthly Report ───────────────────────────────────────────────────────────
function renderMonthly() {
  const months = {};
  transactions.forEach(t => {
    const m = t.date.slice(0,7);
    if (!months[m]) months[m] = {income:0, expense:0};
    months[m][t.type] += t.amount;
  });
  const keys = Object.keys(months).sort();
  const el   = document.getElementById('monthlyReport');
  if (!keys.length) {
    el.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No data</div>';
    return;
  }
  el.innerHTML = keys.map(m => {
    const [y,mo] = m.split('-');
    const label  = new Date(y,mo-1).toLocaleDateString('en-IN',{month:'short'});
    const net    = months[m].income - months[m].expense;
    const color  = net >= 0 ? 'var(--green)' : 'var(--red)';
    const cur    = document.getElementById('filterMonth').value;
    return `<div class="month-cell${cur===m?' active':''}" onclick="document.getElementById('filterMonth').value='${m}';render()">
      <div class="m-name">${label}</div>
      <div class="m-val" style="color:${color}">₹${Math.abs(net)>=1000?Math.round(Math.abs(net)/1000)+'k':Math.round(Math.abs(net))}</div>
    </div>`;
  }).join('');
}

// ─── Transactions ─────────────────────────────────────────────────────────────
function renderTransactions(filtered) {
  const el = document.getElementById('txList');
  if (!filtered.length) {
    el.innerHTML = '<div class="empty-state">No transactions yet.<br>Add your first one above!</div>';
    return;
  }
  el.innerHTML = filtered.map(t => `
    <div class="tx-item">
      <div class="tx-dot ${t.type}"></div>
      <div class="tx-info">
        <div class="tx-name">${t.desc}</div>
        <div class="tx-meta">${t.cat} · ${new Date(t.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
      </div>
      <div class="tx-amount ${t.type}">${t.type==='income'?'+':'−'}₹${t.amount.toLocaleString('en-IN',{maximumFractionDigits:0})}</div>
      <button class="tx-del" onclick="deleteTransaction(${t.id})" title="Delete">×</button>
    </div>`).join('');
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function switchTab(id) {
  document.querySelectorAll('.tab-btn').forEach((b,i) =>
    b.classList.toggle('active', ['chart','cat','monthly'][i]===id));
  document.querySelectorAll('.tab-content').forEach(c =>
    c.classList.toggle('active', c.id==='tab-'+id));
}
