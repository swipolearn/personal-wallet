/**
 * VaultDrive — UIRenderer
 * All DOM rendering: file grids, list rows, stats, modals, toasts.
 */

class UIRenderer {

  /* ── Icons (inline SVG) ──────────────────────────────── */
  static ICONS = {
    image:   `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
    video:   `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path d="m15 10 4.553-2.276A1 1 0 0 1 21 8.677v6.646a1 1 0 0 1-1.447.894L15 14M3 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`,
    audio:   `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    doc:     `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`,
    archive: `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>`,
    code:    `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    other:   `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    folder:  `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
    upload:  `<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    download:`<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    trash:   `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="m19 6-.867 12.142A2 2 0 0 1 16.138 20H7.862a2 2 0 0 1-1.995-1.858L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    rename:  `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    star:    `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    starFill:`<svg width="16" height="16" fill="#f59e0b" viewBox="0 0 24 24" stroke="#f59e0b" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    eye:     `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    close:   `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    check:   `<svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    warn:    `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info:    `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    grid:    `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
    list:    `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    more:    `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
    search:  `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    restore: `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    vault:   `<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1"/></svg>`,
  };

  static getCategoryIcon(category, size = 20) {
    const icons = {
      image: UIRenderer.ICONS.image,
      video: UIRenderer.ICONS.video,
      audio: UIRenderer.ICONS.audio,
      doc:   UIRenderer.ICONS.doc,
      archive: UIRenderer.ICONS.archive,
      code:  UIRenderer.ICONS.code,
      other: UIRenderer.ICONS.other,
    };
    const svg = icons[category] || UIRenderer.ICONS.other;
    return svg.replace(/width="20" height="20"/g, `width="${size}" height="${size}"`);
  }

  static getCategoryColor(category) {
    const colors = {
      image:   '#10b981',
      video:   '#a855f7',
      audio:   '#f97316',
      doc:     '#3b82f6',
      archive: '#eab308',
      code:    '#06b6d4',
      other:   '#6b7280',
    };
    return colors[category] || '#6b7280';
  }

  /* ── File Thumbnail ──────────────────────────────────── */
  static renderThumbnail(file) {
    // Use local dataUrl first (small files), then Wapka CDN URL
    const imgSrc = file.category === 'image'
      ? (file.dataUrl || file.wapkaUrl || null)
      : null;
    if (imgSrc) {
      return `<img src="${imgSrc}" alt="${this.esc(file.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="file-card-thumb-icon" style="display:none;color:${this.getCategoryColor(file.category)}">${this.getCategoryIcon(file.category, 48)}</div>`;
    }
    const color = this.getCategoryColor(file.category);
    return `<div class="file-card-thumb-icon" style="color:${color}">
      ${this.getCategoryIcon(file.category, 48)}
    </div>`;
  }

  static renderRowIcon(file) {
    const imgSrc = file.category === 'image'
      ? (file.dataUrl || file.wapkaUrl || null)
      : null;
    if (imgSrc) {
      return `<img class="file-row-img-preview" src="${imgSrc}" alt="${this.esc(file.name)}" onerror="this.style.display='none'">`;
    }
    const color = this.getCategoryColor(file.category);
    return `<div class="file-row-icon" style="background:${color}18; color:${color}">
      ${this.getCategoryIcon(file.category, 18)}
    </div>`;
  }

  /* ── Badge ───────────────────────────────────────────── */
  static renderBadge(file) {
    const cls = StorageProvider.badgeClass(file.category);
    const label = file.ext === 'pdf' ? 'PDF'
      : file.ext === 'docx' || file.ext === 'doc' ? 'WORD'
      : file.ext === 'xlsx' || file.ext === 'xls' ? 'EXCEL'
      : file.ext === 'pptx' || file.ext === 'ppt' ? 'PPT'
      : file.ext.toUpperCase().slice(0, 5);
    const extraClass = file.ext === 'pdf' ? 'badge-pdf' : '';
    return `<span class="type-badge ${cls} ${extraClass}">${label}</span>`;
  }

  /* ── Date Format ─────────────────────────────────────── */
  static formatDate(iso) {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: diffDays > 365 ? 'numeric' : undefined });
  }

  static esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* ── File Card (Grid) ────────────────────────────────── */
  static renderFileCard(file, selectedIds = new Set()) {
    const isSelected = selectedIds.has(file.id);
    const thumb = this.renderThumbnail(file);
    const badge = this.renderBadge(file);
    const starIcon = file.starred ? UIRenderer.ICONS.starFill : UIRenderer.ICONS.star;

    return `
    <div class="file-card ${isSelected ? 'selected' : ''}" 
         data-id="${file.id}" 
         data-category="${file.category}"
         data-name="${this.esc(file.name)}"
         role="button" tabindex="0" aria-label="${this.esc(file.name)}">
      <div class="file-card-thumbnail">
        ${thumb}
        <div class="file-card-overlay">
          <button class="overlay-btn" data-action="preview" title="Preview">${UIRenderer.ICONS.eye}</button>
          <button class="overlay-btn" data-action="download" title="Download">${UIRenderer.ICONS.download}</button>
          <button class="overlay-btn" data-action="delete" title="Delete">${UIRenderer.ICONS.trash}</button>
        </div>
      </div>
      <button class="star-btn ${file.starred ? 'starred' : ''}" data-action="star" title="${file.starred ? 'Unstar' : 'Star'}">${starIcon}</button>
      <div class="select-check" data-action="select">
        ${isSelected ? UIRenderer.ICONS.check : ''}
      </div>
      <div class="file-card-info">
        <div class="file-card-name" title="${this.esc(file.name)}">${this.esc(file.name)}</div>
        <div class="file-card-meta">
          ${badge}
          <span class="file-card-size">${file.sizeFormatted}</span>
        </div>
      </div>
    </div>`;
  }

  /* ── File Row (List) ─────────────────────────────────── */
  static renderFileRow(file, selectedIds = new Set()) {
    const isSelected = selectedIds.has(file.id);
    const rowIcon = this.renderRowIcon(file);
    const badge = this.renderBadge(file);
    const starIcon = file.starred ? UIRenderer.ICONS.starFill : UIRenderer.ICONS.star;

    return `
    <div class="file-row ${isSelected ? 'selected' : ''}"
         data-id="${file.id}"
         data-category="${file.category}"
         role="row" tabindex="0" aria-label="${this.esc(file.name)}">
      <div class="file-row-name">
        ${rowIcon}
        <div class="file-row-text">
          <div class="file-row-filename truncate" title="${this.esc(file.name)}">${this.esc(file.name)}</div>
          <div class="file-row-ext">.${file.ext}</div>
        </div>
      </div>
      <div class="file-row-type">${badge}</div>
      <div class="file-row-size">${file.sizeFormatted}</div>
      <div class="file-row-date">${this.formatDate(file.uploadedAt)}</div>
      <div class="file-row-actions">
        <button class="row-action-btn" data-action="star" title="${file.starred ? 'Unstar' : 'Star'}">${starIcon}</button>
        <button class="row-action-btn" data-action="preview" title="Preview">${UIRenderer.ICONS.eye}</button>
        <button class="row-action-btn" data-action="download" title="Download">${UIRenderer.ICONS.download}</button>
        <button class="row-action-btn" data-action="rename" title="Rename">${UIRenderer.ICONS.rename}</button>
        <button class="row-action-btn danger" data-action="delete" title="Delete">${UIRenderer.ICONS.trash}</button>
      </div>
    </div>`;
  }

  /* ── Empty State ─────────────────────────────────────── */
  static renderEmptyState(category = 'all', isSearch = false) {
    const messages = {
      all:     { title: 'No files yet', desc: 'Upload your first file to get started. Drag & drop files anywhere or click Upload.' },
      image:   { title: 'No photos or images', desc: 'Upload JPG, PNG, GIF, WEBP, SVG, and more.' },
      video:   { title: 'No videos', desc: 'Upload MP4, MOV, AVI, MKV, and more.' },
      audio:   { title: 'No audio files', desc: 'Upload MP3, WAV, FLAC, AAC, and more.' },
      doc:     { title: 'No documents', desc: 'Upload PDF, DOCX, XLSX, PPT, TXT, and more.' },
      archive: { title: 'No archives', desc: 'Upload ZIP, RAR, 7Z, TAR, and more.' },
      code:    { title: 'No code files', desc: 'Upload HTML, JS, Python, JSON, and more.' },
      starred: { title: 'No starred files', desc: 'Star your most important files for quick access.' },
      trash:   { title: 'Trash is empty', desc: 'Deleted files will appear here.' },
    };
    const msg = isSearch
      ? { title: 'No results found', desc: 'Try a different search term or clear the filters.' }
      : (messages[category] || messages.all);

    const iconSvg = isSearch ? UIRenderer.ICONS.search : UIRenderer.getCategoryIcon(category, 36);

    return `
    <div class="empty-state">
      <div class="empty-state-icon">${iconSvg}</div>
      <h3 class="empty-state-title">${msg.title}</h3>
      <p class="empty-state-desc">${msg.desc}</p>
      ${!isSearch && category !== 'trash' && category !== 'starred'
        ? `<button class="btn btn-primary" id="emptyUploadBtn">${UIRenderer.ICONS.upload} Upload files</button>`
        : ''}
    </div>`;
  }

  /* ── Stat Cards ──────────────────────────────────────── */
  static renderStatCards(stats) {
    const cards = [
      { label: 'Total files',   value: stats.total,                  color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', icon: UIRenderer.ICONS.vault, cat: 'all' },
      { label: 'Photos & images', value: stats.byCategory?.image || 0, color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: UIRenderer.ICONS.image, cat: 'image' },
      { label: 'Documents',     value: stats.byCategory?.doc || 0,   color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', icon: UIRenderer.ICONS.doc,   cat: 'doc' },
      { label: 'Videos',        value: stats.byCategory?.video || 0, color: '#a855f7', bg: 'rgba(168,85,247,0.1)', icon: UIRenderer.ICONS.video, cat: 'video' },
      { label: 'Audio files',   value: stats.byCategory?.audio || 0, color: '#f97316', bg: 'rgba(249,115,22,0.1)', icon: UIRenderer.ICONS.audio, cat: 'audio' },
      { label: 'Storage used',  value: stats.usedFormatted,          color: '#6366f1', bg: 'rgba(99,102,241,0.1)', icon: `<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>`, cat: null },
    ];

    return cards.map((c, i) => `
    <div class="stat-card" style="animation-delay:${i * 50}ms; --card-accent: linear-gradient(135deg, ${c.color}, ${c.color}88)"
         ${c.cat ? `data-nav="${c.cat}"` : ''}>
      <div class="stat-card-icon" style="background:${c.bg}; color:${c.color}">${c.icon}</div>
      <div>
        <div class="stat-card-value" style="color:${c.color}">${c.value}</div>
        <div class="stat-card-label">${c.label}</div>
      </div>
    </div>`).join('');
  }

  /* ── Quick Access ────────────────────────────────────── */
  static renderQuickAccess(files) {
    if (!files.length) return '';
    return files.map((file, i) => {
      const color = this.getCategoryColor(file.category);
      return `
      <div class="quick-access-card" data-id="${file.id}" style="animation-delay:${i * 40}ms">
        <div class="quick-access-icon" style="background:${color}18; color:${color}">
          ${this.getCategoryIcon(file.category, 18)}
        </div>
        <div class="quick-access-info">
          <div class="quick-access-name truncate" title="${this.esc(file.name)}">${this.esc(file.name)}</div>
          <div class="quick-access-detail">${file.sizeFormatted} · ${this.formatDate(file.uploadedAt)}</div>
        </div>
        ${file.starred ? `<span style="color:#f59e0b;flex-shrink:0">${UIRenderer.ICONS.starFill}</span>` : ''}
      </div>`;
    }).join('');
  }

  /* ── Toast ───────────────────────────────────────────── */
  static showToast(type = 'info', title, desc = '') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconMap = {
      success: UIRenderer.ICONS.check,
      error:   UIRenderer.ICONS.warn,
      info:    UIRenderer.ICONS.info,
      warning: UIRenderer.ICONS.warn,
    };

    const id = `toast_${Date.now()}`;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.id = id;
    toast.innerHTML = `
      <div class="toast-icon">${iconMap[type] || UIRenderer.ICONS.info}</div>
      <div class="toast-message">
        <div class="toast-title">${this.esc(title)}</div>
        ${desc ? `<div class="toast-desc">${this.esc(desc)}</div>` : ''}
      </div>`;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('dismissing');
      setTimeout(() => toast.remove(), 350);
    }, 3500);
  }

  /* ── Storage Bar Update ──────────────────────────────── */
  static updateStorageBar(stats) {
    const fill = document.getElementById('storageBarFill');
    const percent = document.getElementById('storagePercent');
    const label = document.getElementById('storageLabel');
    if (fill) {
      fill.style.width = `${stats.percent}%`;
      fill.classList.toggle('warning', stats.percent > 75);
    }
    if (percent) percent.textContent = `${stats.percent}%`;
    if (label) label.textContent = `${stats.usedFormatted} of ${stats.quotaFormatted}`;
  }

  /* ── Nav Counts ──────────────────────────────────────── */
  static updateNavCounts(stats) {
    const byCategory = stats.byCategory || {};
    const map = {
      'nav-all':     stats.total,
      'nav-image':   byCategory.image || 0,
      'nav-doc':     byCategory.doc   || 0,
      'nav-video':   byCategory.video || 0,
      'nav-audio':   byCategory.audio || 0,
      'nav-archive': byCategory.archive || 0,
      'nav-code':    byCategory.code  || 0,
      'nav-other':   byCategory.other || 0,
    };
    Object.entries(map).forEach(([id, count]) => {
      const el = document.getElementById(id + '-count');
      if (el) el.textContent = count;
    });
  }

  /* ── Upload Progress Item ────────────────────────────── */
  static renderUploadItem(file) {
    const ext = file.name.includes('.') ? file.name.split('.').pop() : '?';
    const category = StorageProvider.categorize(ext);
    const color = this.getCategoryColor(category);
    const id = `upload_${file.name.replace(/\W/g, '_')}_${Date.now()}`;
    return { id, html: `
    <div class="upload-item" id="${id}">
      <div class="upload-item-icon" style="background:${color}18; color:${color}">
        ${this.getCategoryIcon(category, 18)}
      </div>
      <div class="upload-item-info">
        <div class="upload-item-name" title="${this.esc(file.name)}">${this.esc(file.name)}</div>
        <div class="upload-item-size">${window.storage.formatBytes(file.size)}</div>
        <div class="upload-progress-bar">
          <div class="upload-progress-fill" id="${id}_bar" style="width:0%"></div>
        </div>
      </div>
      <div class="upload-status-icon" id="${id}_status">
        <div class="spinner" style="width:16px;height:16px;border-width:2px"></div>
      </div>
    </div>`};
  }

  static updateUploadProgress(itemId, percent) {
    const bar    = document.getElementById(itemId + '_bar');
    const status = document.getElementById(itemId + '_status');
    if (percent === -1) {
      if (bar) { bar.style.width = '100%'; bar.style.background = 'var(--danger)'; }
      if (status) status.innerHTML = `<span style="color:var(--danger)">${UIRenderer.ICONS.warn}</span>`;
      return;
    }
    if (bar) bar.style.width = `${percent}%`;
    if (percent >= 100) {
      if (bar) bar.classList.add('done');
      if (status) status.innerHTML = `<span style="color:var(--success)">${UIRenderer.ICONS.check}</span>`;
    }
  }

  /* ── Context Menu ────────────────────────────────────── */
  static showContextMenu(x, y, file, callbacks) {
    this.closeContextMenu();
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.id = 'contextMenu';
    menu.innerHTML = `
      <div class="context-menu-item" data-action="preview">${UIRenderer.ICONS.eye} Preview</div>
      <div class="context-menu-item" data-action="download">${UIRenderer.ICONS.download} Download</div>
      <div class="context-menu-sep"></div>
      <div class="context-menu-item" data-action="rename">${UIRenderer.ICONS.rename} Rename</div>
      <div class="context-menu-item" data-action="star">${file.starred ? UIRenderer.ICONS.starFill : UIRenderer.ICONS.star} ${file.starred ? 'Remove star' : 'Add to starred'}</div>
      <div class="context-menu-sep"></div>
      <div class="context-menu-item danger" data-action="delete">${UIRenderer.ICONS.trash} Move to trash</div>`;

    document.body.appendChild(menu);

    // Adjust position to stay in viewport
    const rect = menu.getBoundingClientRect();
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    menu.style.left = `${Math.min(x, winW - 190)}px`;
    menu.style.top  = `${Math.min(y, winH - menu.offsetHeight - 10)}px`;

    menu.querySelectorAll('.context-menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = item.dataset.action;
        if (callbacks[action]) callbacks[action](file);
        this.closeContextMenu();
      });
    });
  }

  static closeContextMenu() {
    const existing = document.getElementById('contextMenu');
    if (existing) existing.remove();
  }

  /* ── Preview Modal ───────────────────────────────────── */
  static renderPreviewContent(file) {
    // Prefer local dataUrl (instant), fall back to Wapka CDN URL
    const src = file.dataUrl || file.wapkaUrl || null;

    if (file.category === 'image' && src) {
      return `<img class="preview-image" src="${src}" alt="${this.esc(file.name)}" onerror="this.outerHTML='<div class=preview-unsupported>Image could not be loaded from Wapka CDN.</div>'">`;
    }
    if (file.category === 'video' && src) {
      return `<video class="preview-video" controls crossorigin="anonymous"><source src="${src}"><p>Your browser does not support video preview.</p></video>`;
    }
    if (file.category === 'audio' && src) {
      return `<audio class="preview-audio" controls crossorigin="anonymous"><source src="${src}"><p>Your browser does not support audio preview.</p></audio>`;
    }
    if (file.ext === 'pdf' && src) {
      return `<iframe class="preview-pdf" src="${src}" title="${this.esc(file.name)}"></iframe>`;
    }
    const color = this.getCategoryColor(file.category);
    return `
    <div class="preview-unsupported">
      <div style="color:${color};margin-bottom:16px">${this.getCategoryIcon(file.category, 64)}</div>
      <div style="font-size:1.1rem;font-weight:600;color:var(--text-primary);margin-bottom:8px">${this.esc(file.name)}</div>
      <div style="color:var(--text-muted);font-size:0.875rem">Preview not available for this file type.</div>
      ${file.wapkaUrl
        ? `<a href="${file.wapkaUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-blue);font-size:0.875rem;margin-top:12px;display:inline-block;text-decoration:underline">Open file ↗</a>`
        : `<div style="color:var(--text-muted);font-size:0.8rem;margin-top:4px">Upload again to enable download.</div>`}
    </div>`;
  }
}

window.UIRenderer = UIRenderer;
