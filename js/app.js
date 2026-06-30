/**
 * VaultDrive — Main Application Controller
 * Orchestrates: view state, navigation, events, modals, file ops.
 */

class VaultDrive {
  constructor() {
    this.storage = window.storage;
    this.searchEngine = new SearchEngine(this.storage);
    this.uploadManager = new UploadManager(this.storage, (file) => this._onFileUploaded(file));

    this.state = {
      view:       'grid',       // 'grid' | 'list'
      category:   'all',        // current nav category
      sortBy:     'date',
      sortDir:    'desc',
      search:     '',
      selected:   new Set(),
      files:      [],
      isLoading:  false,
    };

    this._init();
  }

  /* ── Init ────────────────────────────────────────────── */
  async _init() {
    this._bindNav();
    this._bindTopbar();
    this._bindUpload();
    this._bindDocumentEvents();
    this._bindSyncStatus();

    // Listen for storage changes (triggered by sync and mutations)
    this.storage.onChange(() => {
      this._loadView();
      this._loadStats();
    });

    // Show loading skeleton immediately
    this._setLoading(true);

    // Sync from Wapka first, then render real data
    await this.storage.syncFromWapka();

    await this._loadStats();
    await this._loadView();
  }

  /* ── Sync Status Badge ───────────────────────────────── */
  _bindSyncStatus() {
    document.addEventListener('vaultdrive:sync', (e) => {
      const badge  = document.getElementById('syncStatusBadge');
      const banner = document.getElementById('offlineBanner');
      if (!badge) return;

      const { status, reason } = e.detail;
      badge.className = `sync-badge sync-badge--${status}`;

      if (status === 'syncing') {
        badge.title     = 'Syncing with Wapka cloud…';
        badge.innerHTML = `<svg class="sync-spin" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;
        if (banner) banner.style.display = 'none';

      } else if (status === 'ok') {
        badge.title     = 'Synced with Wapka cloud — click to refresh';
        badge.innerHTML = `<svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
        if (banner) banner.style.display = 'none';
        setTimeout(() => badge.classList.add('sync-badge--fade'), 4000);

      } else if (status === 'offline') {
        badge.title     = 'Offline — click to retry connection';
        badge.innerHTML = `<svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.56 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>`;

        // Show offline banner with diagnostic message
        if (banner) {
          const { title, detail, fix } = this._getOfflineMessage(reason);
          document.getElementById('offlineBannerTitle').textContent  = title;
          document.getElementById('offlineBannerDetail').textContent = detail;
          document.getElementById('offlineBannerFix').innerHTML      = fix;
          banner.style.display = 'flex';
        }
      }
    });

    // Badge click → retry sync
    const badge = document.getElementById('syncStatusBadge');
    if (badge) {
      badge.style.cursor = 'pointer';
      badge.addEventListener('click', () => {
        if (!badge.classList.contains('sync-badge--syncing')) {
          this.storage.syncFromWapka();
        }
      });
    }

    // Banner retry button
    document.getElementById('offlineRetryBtn')?.addEventListener('click', () => {
      this.storage.syncFromWapka();
    });

    // Banner dismiss
    document.getElementById('offlineDismissBtn')?.addEventListener('click', () => {
      document.getElementById('offlineBanner').style.display = 'none';
    });
  }

  /** Map raw error codes to user-friendly messages. */
  _getOfflineMessage(reason) {
    if (!reason) reason = '';

    if (reason === 'PAGE_SERVED_AS_FILE' || reason.includes('file://')) {
      return {
        title:  'Open via a local server to connect',
        detail: 'Browsers block API calls when a page is opened as a file (file://). VaultDrive must be served over HTTP.',
        fix:    `Run in your terminal: <code>npx serve "d:/personal wallet"</code> &nbsp;then open <strong>http://localhost:3000</strong>`,
      };
    }
    if (reason === 'CORS_BLOCKED' || reason.toLowerCase().includes('cors')) {
      return {
        title:  'API blocked by CORS policy',
        detail: 'The Wapka API is not allowing browser requests from this origin.',
        fix:    'Serve the site over HTTP (not file://) and ensure the Wapka API allows your domain.',
      };
    }
    if (reason === 'ENDPOINT_NOT_FOUND' || reason.toLowerCase().includes('404')) {
      return {
        title:  'Wapka API endpoint not found (404)',
        detail: 'The API URL format may differ for your account. Check your site ID and API key.',
        fix:    'Verify your API key at <a href="https://wapka.org/sites/91228/access/methods" target="_blank" rel="noopener">wapka.org → Access Methods</a>',
      };
    }
    if (reason === 'AUTH_FAILED' || reason.toLowerCase().includes('auth') || reason.toLowerCase().includes('401')) {
      return {
        title:  'API authentication failed',
        detail: 'Your API key may be invalid or expired.',
        fix:    'Get a fresh key at <a href="https://wapka.org/sites/91228/access/methods" target="_blank" rel="noopener">wapka.org → Access Methods</a> and update <code>js/config.js</code>.',
      };
    }
    if (reason.toLowerCase().includes('network') || reason.toLowerCase().includes('failed to fetch')) {
      return {
        title:  'No internet connection',
        detail: 'Could not reach Wapka servers. Showing cached files.',
        fix:    'Check your internet connection and <strong>click the badge or Retry</strong> to reconnect.',
      };
    }
    return {
      title:  'Could not connect to Wapka',
      detail: reason || 'An unknown error occurred.',
      fix:    'Click <strong>Retry</strong> to try again, or check the browser console for details.',
    };
  }

  /* ── Navigation ──────────────────────────────────────── */
  _bindNav() {
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => {
        this.state.category = el.dataset.nav;
        this.state.search = '';
        this.state.selected.clear();

        // Update active state
        document.querySelectorAll('[data-nav]').forEach(n => n.classList.remove('active'));
        el.classList.add('active');

        // Update breadcrumb
        const crumb = document.getElementById('breadcrumbCurrent');
        if (crumb) crumb.textContent = el.dataset.navLabel || '';

        // Clear search input
        const searchInput = document.getElementById('searchInput');
        if (searchInput) { searchInput.value = ''; }
        document.getElementById('searchClear')?.classList.remove('visible');

        this._loadView();
      });
    });
  }

  /* ── Topbar: Search + View Toggle ────────────────────── */
  _bindTopbar() {
    const searchInput = document.getElementById('searchInput');
    const searchClear = document.getElementById('searchClear');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const q = e.target.value;
        this.state.search = q;
        searchClear?.classList.toggle('visible', q.length > 0);

        if (q.trim()) {
          this.searchEngine.search(q, {}, (results) => {
            this._renderFiles(results, true);
          });
        } else {
          this._loadView();
        }
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          searchInput.value = '';
          this.state.search = '';
          searchClear?.classList.remove('visible');
          this._loadView();
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        this.state.search = '';
        searchClear.classList.remove('visible');
        this._loadView();
      });
    }

    // View toggle
    document.getElementById('viewGrid')?.addEventListener('click', () => this._setView('grid'));
    document.getElementById('viewList')?.addEventListener('click', () => this._setView('list'));

    // Sort
    document.getElementById('sortSelect')?.addEventListener('change', (e) => {
      const [sortBy, sortDir] = e.target.value.split('-');
      this.state.sortBy = sortBy;
      this.state.sortDir = sortDir;
      this._loadView();
    });

    // Upload button in topbar
    document.getElementById('uploadBtnTop')?.addEventListener('click', () => this._openUploadModal());
    document.getElementById('uploadBtnSidebar')?.addEventListener('click', () => this._openUploadModal());
  }

  _setView(v) {
    this.state.view = v;
    document.getElementById('viewGrid')?.classList.toggle('active', v === 'grid');
    document.getElementById('viewList')?.classList.toggle('active', v === 'list');
    this._renderFiles(this.state.files);
  }

  /* ── Upload ──────────────────────────────────────────── */
  _bindUpload() {
    const dropOverlay = document.getElementById('dropOverlay');
    const uploadZone  = document.getElementById('uploadZone');
    const fileInput   = document.getElementById('fileInput');

    UploadManager.setupDragDrop(uploadZone, dropOverlay, (files) => {
      this._handleFiles(files);
    });

    uploadZone?.addEventListener('click', () => fileInput?.click());

    document.getElementById('browseFiles')?.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput?.click();
    });

    fileInput?.addEventListener('change', (e) => {
      const files = Array.from(e.target.files);
      if (files.length) this._handleFiles(files);
      fileInput.value = '';
    });
  }

  async _handleFiles(files) {
    // Show upload modal (or ensure it's open)
    this._openUploadModal();

    const progressList = document.getElementById('uploadProgressList');
    if (!progressList) return;

    const itemMap = {};

    // Render all items immediately
    for (const file of files) {
      const { id, html } = UIRenderer.renderUploadItem(file);
      itemMap[file.name] = id;
      progressList.insertAdjacentHTML('beforeend', html);
    }

    // Process uploads
    await this.uploadManager.processFiles(files, (file, percent) => {
      const id = itemMap[file.name];
      if (id) UIRenderer.updateUploadProgress(id, percent);
    });

    // Update done button
    const doneBtn = document.getElementById('uploadDoneBtn');
    if (doneBtn) doneBtn.style.display = 'inline-flex';

    const uploadBtn = document.getElementById('uploadModalUploadBtn');
    if (uploadBtn) uploadBtn.style.display = 'none';
  }

  _onFileUploaded(file) {
    UIRenderer.showToast('success', 'File uploaded', file.name);
  }

  /* ── Data Loading ────────────────────────────────────── */
  async _loadView() {
    this.state.isLoading = true;
    this._setLoading(true);

    const files = await this.storage.getFiles({
      category: this.state.category,
      sortBy:   this.state.sortBy,
      sortDir:  this.state.sortDir,
    });

    this.state.files = files;
    this.state.isLoading = false;
    this._setLoading(false);
    this._renderFiles(files);
  }

  async _loadStats() {
    const stats = await this.storage.getStats();
    UIRenderer.updateStorageBar(stats);
    UIRenderer.updateNavCounts(stats);

    const dashboard = document.getElementById('dashboardStats');
    if (dashboard) {
      dashboard.innerHTML = UIRenderer.renderStatCards(stats);
      dashboard.querySelectorAll('[data-nav]').forEach(el => {
        el.addEventListener('click', () => {
          const navItem = document.querySelector(`.nav-item[data-nav="${el.dataset.nav}"]`);
          if (navItem) navItem.click();
        });
      });
    }

    const recent = await this.storage.getRecentFiles(8);
    const quickGrid = document.getElementById('quickAccessGrid');
    if (quickGrid) {
      quickGrid.innerHTML = recent.length
        ? UIRenderer.renderQuickAccess(recent)
        : '<span style="color:var(--text-muted);font-size:0.875rem">No recent files.</span>';

      quickGrid.querySelectorAll('.quick-access-card').forEach(card => {
        card.addEventListener('click', () => this._handleFileAction('preview', { id: card.dataset.id }));
      });
    }

    // Show/hide dashboard sections
    const dashSection = document.getElementById('dashboardSection');
    if (dashSection) {
      dashSection.style.display = this.state.category === 'all' ? '' : 'none';
    }
  }

  _setLoading(loading) {
    const container = document.getElementById('filesContainer');
    if (!container) return;
    if (loading) {
      container.innerHTML = `<div class="file-grid">${
        Array.from({length: 8}, (_, i) => `
        <div class="file-card" style="animation-delay:${i*30}ms">
          <div class="file-card-thumbnail"><div class="skeleton" style="width:100%;height:100%"></div></div>
          <div class="file-card-info">
            <div class="skeleton" style="height:14px;width:70%;margin-bottom:8px"></div>
            <div class="skeleton" style="height:10px;width:40%"></div>
          </div>
        </div>`).join('')
      }</div>`;
    }
  }

  /* ── Render Files ────────────────────────────────────── */
  _renderFiles(files, isSearch = false) {
    const container = document.getElementById('filesContainer');
    if (!container) return;

    const filterBar = document.getElementById('filterBar');
    if (filterBar) {
      filterBar.style.display = this.state.category === 'all' || isSearch ? '' : 'none';
    }

    // File count label
    const countLabel = document.getElementById('fileCountLabel');
    if (countLabel) {
      countLabel.textContent = files.length
        ? `${files.length} file${files.length !== 1 ? 's' : ''}`
        : '';
    }

    if (files.length === 0) {
      container.innerHTML = UIRenderer.renderEmptyState(this.state.category, isSearch || !!this.state.search);
      container.querySelector('#emptyUploadBtn')?.addEventListener('click', () => this._openUploadModal());
      return;
    }

    const selectedIds = this.state.selected;

    if (this.state.view === 'grid') {
      container.innerHTML = `<div class="file-grid">${
        files.map(f => UIRenderer.renderFileCard(f, selectedIds)).join('')
      }</div>`;
    } else {
      container.innerHTML = `
      <div>
        <div class="file-list-header">
          <span>Name</span><span>Type</span><span>Size</span><span>Uploaded</span><span style="text-align:right">Actions</span>
        </div>
        <div class="file-list">${
          files.map(f => UIRenderer.renderFileRow(f, selectedIds)).join('')
        }</div>
      </div>`;
    }

    this._bindFileEvents(container);
  }

  /* ── File Events ─────────────────────────────────────── */
  _bindFileEvents(container) {
    container.querySelectorAll('[data-id]').forEach(el => {
      const id = el.dataset.id;

      // Double-click or Enter to preview
      el.addEventListener('dblclick', () => this._handleFileAction('preview', { id }));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this._handleFileAction('preview', { id });
      });

      // Action buttons (overlay, row)
      el.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = btn.dataset.action;
          if (action === 'select') {
            this._toggleSelect(id, el);
          } else {
            this._handleFileAction(action, { id });
          }
        });
      });

      // Right-click context menu
      el.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        const file = await this.storage.getFile(id);
        if (!file) return;
        UIRenderer.showContextMenu(e.clientX, e.clientY, file, {
          preview:  (f) => this._handleFileAction('preview',  { id: f.id }),
          download: (f) => this._handleFileAction('download', { id: f.id }),
          rename:   (f) => this._handleFileAction('rename',   { id: f.id }),
          star:     (f) => this._handleFileAction('star',     { id: f.id }),
          delete:   (f) => this._handleFileAction('delete',   { id: f.id }),
        });
      });
    });
  }

  _toggleSelect(id, el) {
    if (this.state.selected.has(id)) {
      this.state.selected.delete(id);
      el.classList.remove('selected');
    } else {
      this.state.selected.add(id);
      el.classList.add('selected');
    }
    this._updateBulkBar();
  }

  _updateBulkBar() {
    const bar = document.getElementById('bulkBar');
    const count = this.state.selected.size;
    if (!bar) return;
    if (count > 0) {
      bar.style.display = 'flex';
      document.getElementById('bulkCount').textContent = `${count} file${count !== 1 ? 's' : ''} selected`;
    } else {
      bar.style.display = 'none';
    }
  }

  /* ── File Actions ────────────────────────────────────── */
  async _handleFileAction(action, { id }) {
    const file = await this.storage.getFile(id);
    if (!file) {
      UIRenderer.showToast('error', 'File not found', 'The file may have been deleted.');
      return;
    }

    switch (action) {
      case 'preview':  this._openPreview(file); break;
      case 'download': this._downloadFile(file); break;
      case 'rename':   this._openRenameModal(file); break;
      case 'star':     this._toggleStar(file); break;
      case 'delete':   this._openDeleteModal(file); break;
    }
  }

  _downloadFile(file) {
    // Prefer local dataUrl (small previewed files), then Wapka CDN URL
    const href = file.dataUrl || file.wapkaUrl || null;
    if (href) {
      const a    = document.createElement('a');
      a.href     = href;
      a.download = file.name;
      a.target   = '_blank';
      a.rel      = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      UIRenderer.showToast('info', 'Download started', file.name);
    } else {
      UIRenderer.showToast('warning', 'No download link', 'This file has no download URL. It may still be uploading.');
    }
  }

  async _toggleStar(file) {
    await this.storage.toggleStar(file.id);
    const action = file.starred ? 'Removed from starred' : 'Added to starred';
    UIRenderer.showToast('success', action, file.name);
  }

  /* ── Preview Modal ───────────────────────────────────── */
  _openPreview(file) {
    const backdrop = document.getElementById('previewModal');
    if (!backdrop) return;

    document.getElementById('previewTitle').textContent       = file.name;
    document.getElementById('previewContent').innerHTML      = UIRenderer.renderPreviewContent(file);
    document.getElementById('previewMetaName').textContent   = file.name;
    document.getElementById('previewMetaSize').textContent   = file.sizeFormatted;
    document.getElementById('previewMetaType').textContent   = (file.ext || '').toUpperCase();
    document.getElementById('previewMetaDate').textContent   = UIRenderer.formatDate(file.uploadedAt);

    // Show download button if we have any URL (dataUrl OR wapkaUrl)
    const downloadBtn = document.getElementById('previewDownloadBtn');
    if (downloadBtn) {
      downloadBtn.onclick = () => this._downloadFile(file);
      downloadBtn.style.display = file.dataUrl ? 'inline-flex' : 'none';
    }

    backdrop.style.display = 'flex';
    backdrop.dataset.fileId = file.id;
  }

  /* ── Upload Modal ────────────────────────────────────── */
  _openUploadModal() {
    const modal = document.getElementById('uploadModal');
    if (!modal) return;
    document.getElementById('uploadProgressList').innerHTML = '';
    document.getElementById('uploadDoneBtn').style.display = 'none';
    document.getElementById('uploadModalUploadBtn').style.display = 'inline-flex';
    modal.style.display = 'flex';
  }

  /* ── Rename Modal ────────────────────────────────────── */
  _openRenameModal(file) {
    const modal = document.getElementById('renameModal');
    if (!modal) return;
    const input = document.getElementById('renameInput');
    if (input) {
      input.value = file.name;
      setTimeout(() => {
        input.focus();
        // Select name without extension
        const dotIdx = file.name.lastIndexOf('.');
        input.setSelectionRange(0, dotIdx > 0 ? dotIdx : file.name.length);
      }, 100);
    }
    modal.style.display = 'flex';
    modal.dataset.fileId = file.id;
  }

  /* ── Delete Modal ────────────────────────────────────── */
  _openDeleteModal(file) {
    const modal = document.getElementById('deleteModal');
    if (!modal) return;
    document.getElementById('deleteFileName').textContent = `"${file.name}"`;
    modal.style.display = 'flex';
    modal.dataset.fileId = file.id;
  }

  /* ── Document-level Events ───────────────────────────── */
  _bindDocumentEvents() {
    // Close context menu on click
    document.addEventListener('click', () => UIRenderer.closeContextMenu());

    // Modal backdrops
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.style.display = 'none';
      });
    });

    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.closest('.modal-backdrop').style.display = 'none';
      });
    });

    // Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach(m => m.style.display = 'none');
        UIRenderer.closeContextMenu();
        this.state.selected.clear();
        this._updateBulkBar();
      }
    });

    // Upload modal — confirm upload btn
    document.getElementById('uploadModalUploadBtn')?.addEventListener('click', () => {
      document.getElementById('fileInput')?.click();
    });

    // Upload done
    document.getElementById('uploadDoneBtn')?.addEventListener('click', () => {
      document.getElementById('uploadModal').style.display = 'none';
    });

    // Rename confirm
    document.getElementById('renameConfirmBtn')?.addEventListener('click', async () => {
      const modal = document.getElementById('renameModal');
      const id = modal?.dataset.fileId;
      const newName = document.getElementById('renameInput')?.value?.trim();
      if (!id || !newName) return;

      try {
        await this.storage.updateFile(id, { name: newName });
        modal.style.display = 'none';
        UIRenderer.showToast('success', 'File renamed', newName);
      } catch (err) {
        UIRenderer.showToast('error', 'Rename failed', err.message);
      }
    });

    // Delete confirm
    document.getElementById('deleteConfirmBtn')?.addEventListener('click', async () => {
      const modal = document.getElementById('deleteModal');
      const id = modal?.dataset.fileId;
      if (!id) return;

      try {
        await this.storage.deleteFile(id);
        modal.style.display = 'none';
        UIRenderer.showToast('success', 'Moved to trash', 'File moved to trash.');
        this.state.selected.delete(id);
        this._updateBulkBar();
      } catch (err) {
        UIRenderer.showToast('error', 'Delete failed', err.message);
      }
    });

    // Bulk delete
    document.getElementById('bulkDeleteBtn')?.addEventListener('click', async () => {
      const ids = Array.from(this.state.selected);
      if (ids.length === 0) return;
      await this.storage.bulkDelete(ids);
      this.state.selected.clear();
      this._updateBulkBar();
      UIRenderer.showToast('success', 'Files moved to trash', `${ids.length} file${ids.length !== 1 ? 's' : ''} moved to trash.`);
    });

    // Bulk deselect
    document.getElementById('bulkDeselectBtn')?.addEventListener('click', () => {
      this.state.selected.clear();
      this._updateBulkBar();
      this._renderFiles(this.state.files);
    });

    // Sidebar mobile toggle
    document.getElementById('menuToggle')?.addEventListener('click', () => {
      document.querySelector('.sidebar')?.classList.toggle('open');
    });

    // Filter chips
    document.querySelectorAll('[data-filter-type]').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('[data-filter-type]').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const type = chip.dataset.filterType;
        this.storage.getFiles({ category: type === 'all' ? 'all' : type, sortBy: this.state.sortBy, sortDir: this.state.sortDir })
          .then(files => this._renderFiles(files));
      });
    });

    // Trash: restore & permanent delete
    document.addEventListener('click', async (e) => {
      const restoreBtn = e.target.closest('[data-restore]');
      const permDeleteBtn = e.target.closest('[data-permdelete]');
      if (restoreBtn) {
        const id = restoreBtn.dataset.restore;
        await this.storage.restoreFile(id);
        UIRenderer.showToast('success', 'File restored', 'File has been restored.');
      }
      if (permDeleteBtn) {
        const id = permDeleteBtn.dataset.permdelete;
        await this.storage.permanentDelete(id);
        UIRenderer.showToast('info', 'File permanently deleted', '');
      }
    });
  }
}

// Boot
document.addEventListener('DOMContentLoaded', () => {
  window.app = new VaultDrive();
});
