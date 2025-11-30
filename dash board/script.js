// script.js — Dashboard mini-app (client-side only)
/* Features:
   - Data in JS array
   - Search, filters, sort by columns
   - Pagination
   - Sidebar toggle, theme toggle
   - Edit (inline), Delete
*/

(() => {
  const state = {
    data: [],             // all rows
    filtered: [],         // after search/filter/sort
    statusFilter: 'All',
    searchQuery: '',
    sort: { key: null, dir: 1 }, // dir: 1 asc, -1 desc
    page: 1,
    pageSize: 10
  };

  // sample data generator
  function generateData() {
    const statuses = ['Delivered','Pending','Cancelled'];
    const names = ['Olivia Martinez','Marcus Thornton','Aisha Kumar','Lucas Bennett','Sally Rhodes','James Carter'];
    const titles = ['Campaign #7', 'Campaign #21', 'Campaign #15', 'Campaign #38','Campaign #92','Campaign #11'];
    const budgets = [12450,8790,15620,22140,9800,5600];
    const dates = ['2025-01-15','2025-01-17','2025-01-16','2025-01-13','2025-01-21','2025-01-12'];

    const rows = [];
    for (let i=0;i<24;i++){
      const idx = i % titles.length;
      rows.push({
        id: i+1,
        campaign: `${titles[idx]} ${i+1}`,
        projectId: `2024-WD-${100+i}`,
        budget: budgets[idx] + (i*120),
        lead: names[i % names.length],
        date: dates[idx],
        status: statuses[(i + idx) % statuses.length]
      });
    }
    return rows;
  }

  // DOM refs
  const ordersBody = document.getElementById('ordersBody');
  const ordersTable = document.getElementById('ordersTable');
  const paginationEl = document.getElementById('pagination');
  const pageSizeSelect = document.getElementById('pageSize');
  const chips = document.querySelectorAll('.filter-group .chip');
  const searchInput = document.getElementById('globalSearch');
  const sidebar = document.getElementById('sidebar');
  const collapseBtn = document.getElementById('collapseBtn');
  const hamburger = document.getElementById('hamburger');
  const themeToggle = document.getElementById('themeToggle');

  // init
  function init(){
    state.data = generateData();
    state.filtered = state.data.slice();
    bindUI();
    render();
    applyThemeFromStorage();
  }

  function bindUI(){
    // status chips
    chips.forEach(chip => chip.addEventListener('click', onChipClick));

    // page size
    pageSizeSelect.addEventListener('change', (e) => {
      state.pageSize = parseInt(e.target.value,10);
      state.page = 1;
      render();
    });

    // search
    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value.trim();
      state.page = 1;
      applyFilters();
    });

    // sort by header
    document.querySelectorAll('th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const key = th.getAttribute('data-sort');
        if (state.sort.key === key) state.sort.dir *= -1;
        else { state.sort.key = key; state.sort.dir = 1; }
        applySort();
        render();
      });
    });

    // sidebar collapse
    collapseBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
    hamburger.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });

    // theme
    themeToggle.addEventListener('click', toggleTheme);
  }

  function onChipClick(e){
    chips.forEach(c=>c.classList.remove('active'));
    e.currentTarget.classList.add('active');
    state.statusFilter = e.currentTarget.dataset.status;
    state.page = 1;
    applyFilters();
  }

  // filters + search
  function applyFilters(){
    const s = state.searchQuery.toLowerCase();
    state.filtered = state.data.filter(row => {
      const statusOk = (state.statusFilter==='All') || (row.status === state.statusFilter);
      const q = s.length === 0 || (
        String(row.campaign).toLowerCase().includes(s) ||
        String(row.lead).toLowerCase().includes(s) ||
        String(row.projectId).toLowerCase().includes(s)
      );
      return statusOk && q;
    });
    applySort();
    render();
  }

  // sort
  function applySort(){
    const key = state.sort.key;
    if(!key) return;
    state.filtered.sort((a,b)=>{
      let va = a[key], vb = b[key];
      if (key === 'budget') { va = Number(va); vb = Number(vb); }
      else { va = String(va).toLowerCase(); vb = String(vb).toLowerCase(); }
      if (va < vb) return -1 * state.sort.dir;
      if (va > vb) return 1 * state.sort.dir;
      return 0;
    });
  }

  // render table rows for current page
  function render(){
    // update stats (simple derived)
    document.getElementById('statActive').textContent = state.data.length;
    const totalBudget = state.data.reduce((s,r)=>s + Number(r.budget),0);
    document.getElementById('statBudget').textContent = formatCurrency(totalBudget);
    // render rows
    const start = (state.page - 1) * state.pageSize;
    const end = start + state.pageSize;
    const pageRows = state.filtered.slice(start,end);

    ordersBody.innerHTML = '';
    pageRows.forEach(row => {
      const tr = document.createElement('tr');

      tr.innerHTML = `
        <td><input type="checkbox" class="row-check"></td>
        <td>
          <div class="campaign-title">${escapeHtml(row.campaign)}</div>
          <div class="muted small">${escapeHtml(row.projectId)}</div>
        </td>
        <td>${formatCurrency(row.budget)}</td>
        <td>${escapeHtml(row.lead)}</td>
        <td>${escapeHtml(row.date)}</td>
        <td><span class="badge ${row.status.toLowerCase()}">${escapeHtml(row.status)}</span></td>
        <td class="cell-actions">
          <button class="btn ghost" data-action="edit" data-id="${row.id}">Edit</button>
          <button class="btn ghost danger" data-action="delete" data-id="${row.id}">Delete</button>
        </td>
      `;

      // action handlers
      tr.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', onActionClick);
      });

      ordersBody.appendChild(tr);
    });

    renderPagination();
  }

  // actions: edit/delete
  function onActionClick(e){
    const id = Number(e.currentTarget.dataset.id);
    const action = e.currentTarget.dataset.action;
    if(action === 'delete'){
      if(confirm('Delete this row?')) {
        state.data = state.data.filter(r => r.id !== id);
        applyFilters();
      }
    } else if(action === 'edit'){
      // inline edit: prompt quick editor
      const row = state.data.find(r=>r.id===id);
      if(!row) return;
      const newLead = prompt('Edit Lead Designer name:', row.lead);
      if(newLead !== null){
        row.lead = newLead.trim() || row.lead;
        applyFilters();
      }
    }
  }

  // pagination
  function renderPagination(){
    paginationEl.innerHTML = '';
    const total = state.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    // previous
    const prev = createPageBtn('Prev', state.page>1, () => { if(state.page>1) { state.page--; render(); } });
    paginationEl.appendChild(prev);

    // page numbers (compact)
    const startPage = Math.max(1, state.page - 2);
    const endPage = Math.min(totalPages, state.page + 2);
    for(let p = startPage; p<=endPage; p++){
      const btn = createPageBtn(p, true, ()=>{ state.page = p; render(); });
      if(p === state.page) btn.classList.add('active');
      paginationEl.appendChild(btn);
    }

    // next
    const next = createPageBtn('Next', state.page < totalPages, () => { if(state.page < totalPages){ state.page++; render(); }});
    paginationEl.appendChild(next);
  }

  function createPageBtn(text, enabled, onClick){
    const b = document.createElement('button');
    b.className = 'page-btn';
    b.textContent = text;
    if(!enabled) b.disabled = true;
    if(enabled) b.addEventListener('click', onClick);
    return b;
  }

  // helpers
  function formatCurrency(v){
    return '$' + Number(v).toLocaleString();
  }
  function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

  // theme toggle
  function toggleTheme(){
    const root = document.documentElement;
    root.classList.toggle('dark');
    localStorage.setItem('theme-dark', root.classList.contains('dark'));
  }
  function applyThemeFromStorage(){
    const dark = localStorage.getItem('theme-dark') === 'true';
    if(dark) document.documentElement.classList.add('dark');
  }

  // initial
  init();

})();
