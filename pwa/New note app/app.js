/* ── State ─────────────────────────────────────────────────────── */
const COLORS = ['#7c3aed','#a855f7','#ec4899','#ef4444','#f59e0b','#22c55e','#3b82f6','#06b6d4','#14b8a6','#f97316'];
const TAG_PALETTE = ['#7c3aed','#a855f7','#ec4899','#ef4444','#f59e0b','#22c55e','#3b82f6','#06b6d4'];

let state = {
  notes: [],
  categories: [
    { id: 'personal', name: 'Personal', color: '#7c3aed' },
    { id: 'work',     name: 'Work',     color: '#3b82f6' },
    { id: 'ideas',    name: 'Ideas',    color: '#f59e0b' },
    { id: 'todos',    name: 'To-Dos',   color: '#22c55e' },
  ],
  activeCategory: 'all',
  activeTag: null,
  search: '',
  viewGrid: true,
  sort: 'updated',
  editId: null,
  newCatColor: COLORS[0],
};

/* ── Persistence ───────────────────────────────────────────────── */
const save  = () => localStorage.setItem('noteapp_v2', JSON.stringify({ notes: state.notes, categories: state.categories }));
const load  = () => {
  try {
    const d = JSON.parse(localStorage.getItem('noteapp_v2') || '{}');
    if (d.notes)      state.notes      = d.notes;
    if (d.categories) state.categories = d.categories;
  } catch (_) {}
};

/* ── Helpers ───────────────────────────────────────────────────── */
const uid   = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fmtDate = iso => {
  const d = new Date(iso), now = new Date();
  const diff = now - d;
  if (diff < 60000)   return 'just now';
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000)return `${Math.floor(diff/3600000)}h ago`;
  if (diff < 604800000)return `${Math.floor(diff/86400000)}d ago`;
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
};
const tagColor = tag => TAG_PALETTE[Math.abs([...tag].reduce((a,c)=>a+c.charCodeAt(0),0)) % TAG_PALETTE.length];
const stripHtml = h => {
  const t = document.createElement('div'); t.innerHTML = h; return t.textContent || '';
};
const toast = (msg, dur = 2200) => {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(()=> el.classList.remove('show'), dur);
};

/* ── Filter & Sort ─────────────────────────────────────────────── */
function filteredNotes() {
  let list = [...state.notes];
  if (state.activeCategory === 'pinned') list = list.filter(n => n.pinned);
  else if (state.activeCategory !== 'all') list = list.filter(n => n.category === state.activeCategory);
  if (state.activeTag) list = list.filter(n => n.tags && n.tags.includes(state.activeTag));
  if (state.search.trim()) {
    const rx = new RegExp(escRx(state.search.trim()), 'gi');
    list = list.filter(n => rx.test(n.title) || rx.test(stripHtml(n.content)));
  }
  list.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (state.sort === 'title')   return a.title.localeCompare(b.title);
    if (state.sort === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });
  return list;
}

/* ── Render: Sidebar ───────────────────────────────────────────── */
function renderSidebar() {
  // nav items
  const navItems = [
    { id:'all',    icon:'📋', label:'All Notes' },
    { id:'pinned', icon:'📌', label:'Pinned'    },
  ];
  document.getElementById('nav-fixed').innerHTML = navItems.map(item => {
    const cnt = item.id === 'all' ? state.notes.length : state.notes.filter(n=>n.pinned).length;
    return `<div class="nav-item${state.activeCategory===item.id ?' active':''}" data-cat="${item.id}">
      <span class="nav-item-left">${item.icon} ${item.label}</span>
      <span class="nav-badge">${cnt}</span>
    </div>`;
  }).join('');

  // categories
  const catHtml = state.categories.map(c => {
    const cnt = state.notes.filter(n => n.category === c.id).length;
    return `<div class="nav-item${state.activeCategory===c.id ?' active':''}" data-cat="${c.id}">
      <span class="nav-item-left"><span class="cat-dot" style="background:${c.color}"></span>${c.name}</span>
      <span class="nav-badge">${cnt}</span>
    </div>`;
  }).join('');
  document.getElementById('nav-categories').innerHTML = catHtml;

  // tags cloud
  const allTags = [...new Set(state.notes.flatMap(n => n.tags || []))];
  document.getElementById('sidebar-tags').innerHTML = allTags.length
    ? allTags.map(t => `<span class="sidebar-tag${state.activeTag===t?' active':''}" data-tag="${t}">#${t}</span>`).join('')
    : `<span style="font-size:.76rem;color:var(--text3)">No tags yet</span>`;
}

/* ── Render: Notes ─────────────────────────────────────────────── */
function renderNotes() {
  const grid  = document.getElementById('notes-grid');
  const list  = filteredNotes();
  const query = state.search.trim();
  const rx    = query ? new RegExp(`(${escRx(query)})`, 'gi') : null;

  document.getElementById('notes-count').textContent =
    `${list.length} note${list.length !== 1 ? 's' : ''}`;

  grid.className = 'notes-grid' + (state.viewGrid ? '' : ' list-view');

  if (!list.length) {
    grid.innerHTML = `<div id="empty-state" style="grid-column:1/-1">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
      </svg>
      <p>${query || state.activeTag ? 'No notes match your search.' : 'No notes yet.'}</p>
      <span>${query || state.activeTag ? 'Try different keywords or tags.' : 'Click "+ New Note" to get started.'}</span>
    </div>`;
    return;
  }

  const hl = s => rx ? s.replace(rx, '<mark class="search-hl">$1</mark>') : s;

  grid.innerHTML = list.map(note => {
    const cat  = state.categories.find(c => c.id === note.category);
    const tags = (note.tags || []).slice(0, 4).map(t => {
      const col = tagColor(t);
      return `<span class="tag-chip" style="border-color:${col}30;color:${col};background:${col}18">#${t}</span>`;
    }).join('');
    const preview = hl(stripHtml(note.content).slice(0, 180));
    const title   = hl(note.title || 'Untitled');
    return `<div class="note-card${note.pinned?' pinned':''}" data-id="${note.id}">
      <div class="note-card-actions">
        <button class="card-action-btn" data-pin="${note.id}" title="Pin">${note.pinned?'📌':'📍'}</button>
        <button class="card-action-btn danger" data-del="${note.id}" title="Delete">🗑️</button>
      </div>
      <div class="note-card-header">
        <div class="note-title">${title}</div>
        ${note.pinned ? '<span class="note-pin">📌</span>' : ''}
      </div>
      ${preview ? `<div class="note-preview">${preview}</div>` : ''}
      <div class="note-footer">
        ${cat ? `<span class="note-category" style="background:${cat.color}22;color:${cat.color}">${cat.name}</span>` : ''}
        ${tags}
        <span class="note-date">${fmtDate(note.updatedAt)}</span>
      </div>
    </div>`;
  }).join('');
}

function render() { renderSidebar(); renderNotes(); }

/* ── Modal ─────────────────────────────────────────────────────── */
let modalTags = [];

function openModal(note = null) {
  state.editId = note?.id || null;
  modalTags = note ? [...(note.tags || [])] : [];

  document.getElementById('modal-title-input').value = note?.title || '';
  document.getElementById('editor').innerHTML = note?.content || '';
  document.getElementById('category-select').value = note?.category || '';
  updatePinToggle(note?.pinned || false);
  renderModalTags();
  populateCategorySelect();
  document.getElementById('btn-delete-note').style.display = note ? 'flex' : 'none';
  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('modal-title-input').focus(), 80);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  state.editId = null;
}

function saveNote() {
  const title   = document.getElementById('modal-title-input').value.trim();
  const content = document.getElementById('editor').innerHTML;
  const category= document.getElementById('category-select').value;
  const pinned  = document.getElementById('pin-toggle').classList.contains('pinned');

  if (!title && !stripHtml(content).trim()) { toast('⚠️ Note is empty'); return; }

  if (state.editId) {
    const idx = state.notes.findIndex(n => n.id === state.editId);
    if (idx !== -1) {
      state.notes[idx] = { ...state.notes[idx], title: title||'Untitled', content, category, tags: modalTags, pinned, updatedAt: new Date().toISOString() };
    }
  } else {
    state.notes.unshift({ id: uid(), title: title||'Untitled', content, category, tags: modalTags, pinned, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  }
  save(); render(); closeModal();
  toast(state.editId ? '✅ Note updated' : '✅ Note created');
}

function deleteNote(id) {
  if (!confirm('Delete this note?')) return;
  state.notes = state.notes.filter(n => n.id !== id);
  save(); render(); closeModal();
  toast('🗑️ Note deleted');
}

function togglePin(id) {
  const n = state.notes.find(n => n.id === id);
  if (n) { n.pinned = !n.pinned; n.updatedAt = new Date().toISOString(); save(); render(); }
}

/* ── Modal Tags ────────────────────────────────────────────────── */
function renderModalTags() {
  const wrap = document.getElementById('tags-input-wrap');
  const inp  = document.getElementById('tag-input');
  wrap.querySelectorAll('.tag-chip-remove').forEach(e => e.remove());
  modalTags.forEach(t => {
    const col = tagColor(t);
    const chip = document.createElement('span');
    chip.className = 'tag-chip-remove';
    chip.style.cssText = `border-color:${col}40;color:${col};background:${col}18`;
    chip.innerHTML = `#${t}<button type="button" data-rtag="${t}">×</button>`;
    wrap.insertBefore(chip, inp);
  });
}

function addTag(raw) {
  const t = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g,'');
  if (!t || modalTags.includes(t) || modalTags.length >= 8) return;
  modalTags.push(t); renderModalTags();
}

function removeTag(t) { modalTags = modalTags.filter(x => x !== t); renderModalTags(); }

/* ── Category Select ───────────────────────────────────────────── */
function populateCategorySelect() {
  const sel = document.getElementById('category-select');
  sel.innerHTML = `<option value="">No category</option>` +
    state.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

/* ── Pin Toggle ────────────────────────────────────────────────── */
function updatePinToggle(pinned) {
  const btn = document.getElementById('pin-toggle');
  btn.classList.toggle('pinned', pinned);
  btn.innerHTML = `📌 ${pinned ? 'Pinned' : 'Pin'}`;
}

/* ── Category Modal ────────────────────────────────────────────── */
function openCatModal() {
  renderCatModal();
  document.getElementById('cat-modal-overlay').classList.add('open');
}
function closeCatModal() { document.getElementById('cat-modal-overlay').classList.remove('open'); }

function renderCatModal() {
  document.getElementById('color-pick').innerHTML = COLORS.map(c =>
    `<span class="color-dot${c===state.newCatColor?' selected':''}" style="background:${c}" data-color="${c}"></span>`
  ).join('');
  document.getElementById('cat-list').innerHTML = state.categories.map(c =>
    `<div class="cat-row">
      <span class="cat-dot" style="background:${c.color}"></span>
      <span class="cat-row-name">${c.name}</span>
      <button class="cat-row-del" data-catdel="${c.id}" title="Remove">✕</button>
    </div>`
  ).join('');
}

function addCategory() {
  const name = document.getElementById('new-cat-name').value.trim();
  if (!name) return;
  if (state.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) { toast('Category exists'); return; }
  state.categories.push({ id: uid(), name, color: state.newCatColor });
  document.getElementById('new-cat-name').value = '';
  save(); render(); renderCatModal();
}

function deleteCategory(id) {
  state.categories = state.categories.filter(c => c.id !== id);
  state.notes.forEach(n => { if (n.category === id) n.category = ''; });
  save(); render(); renderCatModal();
}

/* ── Rich Text ─────────────────────────────────────────────────── */
function execCmd(cmd, val = null) {
  document.getElementById('editor').focus();
  document.execCommand(cmd, false, val);
  updateRichBar();
}

function updateRichBar() {
  ['bold','italic','underline','strikeThrough','insertOrderedList','insertUnorderedList'].forEach(cmd => {
    const btn = document.querySelector(`.rich-btn[data-cmd="${cmd}"]`);
    if (btn) btn.classList.toggle('active', document.queryCommandState(cmd));
  });
}

/* ── Event Delegation ──────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  load();

  /* Header */
  document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('collapsed');
  });
  document.getElementById('btn-new-note').addEventListener('click', () => openModal());
  document.getElementById('btn-view-grid').addEventListener('click', () => {
    state.viewGrid = true;
    document.getElementById('btn-view-grid').classList.add('active');
    document.getElementById('btn-view-list').classList.remove('active');
    renderNotes();
  });
  document.getElementById('btn-view-list').addEventListener('click', () => {
    state.viewGrid = false;
    document.getElementById('btn-view-list').classList.add('active');
    document.getElementById('btn-view-grid').classList.remove('active');
    renderNotes();
  });

  /* Search */
  let searchT;
  document.getElementById('search').addEventListener('input', e => {
    clearTimeout(searchT);
    searchT = setTimeout(() => { state.search = e.target.value; renderNotes(); }, 160);
  });

  /* Sort */
  document.getElementById('sort-select').addEventListener('change', e => { state.sort = e.target.value; renderNotes(); });

  /* Sidebar nav */
  document.getElementById('sidebar').addEventListener('click', e => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { state.activeCategory = cat.dataset.cat; state.activeTag = null; render(); return; }
    const tag = e.target.closest('[data-tag]');
    if (tag) {
      state.activeTag = state.activeTag === tag.dataset.tag ? null : tag.dataset.tag;
      render(); return;
    }
  });

  /* Notes grid delegation */
  document.getElementById('notes-grid').addEventListener('click', e => {
    if (e.target.closest('[data-pin]')) { e.stopPropagation(); togglePin(e.target.closest('[data-pin]').dataset.pin); return; }
    if (e.target.closest('[data-del]')) { e.stopPropagation(); deleteNote(e.target.closest('[data-del]').dataset.del); return; }
    const card = e.target.closest('[data-id]');
    if (card) { const n = state.notes.find(x => x.id === card.dataset.id); if (n) openModal(n); }
  });

  /* Modal overlay close */
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-overlay')) closeModal();
  });
  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-save-note').addEventListener('click', saveNote);
  document.getElementById('btn-delete-note').addEventListener('click', () => deleteNote(state.editId));
  document.getElementById('pin-toggle').addEventListener('click', e => {
    e.currentTarget.classList.toggle('pinned');
    const p = e.currentTarget.classList.contains('pinned');
    e.currentTarget.innerHTML = `📌 ${p? 'Pinned':'Pin'}`;
  });

  /* Rich text toolbar */
  document.getElementById('rich-toolbar').addEventListener('click', e => {
    const btn = e.target.closest('.rich-btn');
    if (!btn) return;
    const cmd = btn.dataset.cmd;
    if (cmd === 'createLink') {
      const url = prompt('Enter URL:'); if (url) execCmd('createLink', url);
    } else if (cmd === 'formatBlock') {
      execCmd('formatBlock', btn.dataset.val);
    } else { execCmd(cmd); }
  });

  document.getElementById('editor').addEventListener('keyup', updateRichBar);
  document.getElementById('editor').addEventListener('mouseup', updateRichBar);

  /* Tags */
  document.getElementById('tag-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(e.target.value); e.target.value = ''; }
    else if (e.key === 'Backspace' && !e.target.value && modalTags.length) { removeTag(modalTags[modalTags.length-1]); }
  });
  document.getElementById('tags-input-wrap').addEventListener('click', e => {
    if (e.target.dataset.rtag) removeTag(e.target.dataset.rtag);
    else document.getElementById('tag-input').focus();
  });

  /* Category modal */
  document.getElementById('btn-manage-cats').addEventListener('click', openCatModal);
  document.getElementById('btn-close-cat-modal').addEventListener('click', closeCatModal);
  document.getElementById('btn-add-cat').addEventListener('click', addCategory);
  document.getElementById('new-cat-name').addEventListener('keydown', e => { if (e.key === 'Enter') addCategory(); });
  document.getElementById('cat-modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('cat-modal-overlay')) closeCatModal();
  });
  document.getElementById('color-pick').addEventListener('click', e => {
    if (e.target.dataset.color) { state.newCatColor = e.target.dataset.color; renderCatModal(); }
  });
  document.getElementById('cat-list').addEventListener('click', e => {
    if (e.target.dataset.catdel) deleteCategory(e.target.dataset.catdel);
  });

  /* Keyboard shortcuts */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); openModal(); }
    if (e.key === 'Escape') { closeModal(); closeCatModal(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 's' && state.editId !== null || document.getElementById('modal-overlay').classList.contains('open')) {
      if ((e.ctrlKey||e.metaKey) && e.key==='s') { e.preventDefault(); saveNote(); }
    }
  });

  /* PWA */
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});

  /* Initial render with demo notes if empty */
  if (!state.notes.length) {
    state.notes = [
      { id: uid(), title: 'Welcome to NoteApp ✨', content: '<p>This is your <strong>Enhanced Note App</strong>! Here\'s what you can do:</p><ul><li>Create <em>rich text</em> notes with formatting</li><li>Organize with <strong>categories</strong> and <span style="color:#a855f7">#tags</span></li><li>Search across all your notes</li><li>Pin important notes to the top</li></ul><p>Press <code>Ctrl+N</code> to create a new note!</p>', category: 'personal', tags: ['welcome','tips'], pinned: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: uid(), title: 'Project Ideas 💡', content: '<p>Some ideas to explore:</p><ul><li>Build a habit tracker</li><li>Create a recipe book app</li><li>Design a budget planner</li></ul><blockquote>The best way to have a good idea is to have lots of ideas.</blockquote>', category: 'ideas', tags: ['projects','ideas'], pinned: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: uid(), title: 'Work Tasks 📋', content: '<ul><li>Review pull requests</li><li>Update project documentation</li><li>Schedule team standup</li><li>Prepare quarterly report</li></ul>', category: 'work', tags: ['tasks','work'], pinned: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ];
    save();
  }

  render();
  document.getElementById('btn-view-grid').classList.add('active');
});
