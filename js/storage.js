/**
 * VaultDrive — StorageProvider (Production / Wapka-backed)
 *
 * Architecture:
 *   Primary store  → Wapka Site API (real cloud)
 *   Secondary store → localStorage (offline cache, fast reads)
 *   Local-only meta → starred, deleted/trash (stored in localStorage only)
 *
 * On page load: syncFromWapka() fetches the remote list and merges with
 * any local-only metadata. Reads use the cache; cache is refreshed after
 * CACHE_TTL_MS or on explicit sync. Writes go to Wapka first, then cache.
 *
 * If the API is unreachable, the app shows the last cached list (offline mode).
 */

const STORAGE_KEY  = (window.VaultConfig && window.VaultConfig.CACHE_KEY) || 'vaultdrive_files';
const CACHE_TTL_MS = (window.VaultConfig && window.VaultConfig.CACHE_TTL_MS) || 5 * 60 * 1000;
const QUOTA_BYTES  = (window.VaultConfig && window.VaultConfig.QUOTA_BYTES)  || 15 * 1024 * 1024 * 1024;
const SYNC_TS_KEY  = 'vaultdrive_last_sync';
const CACHE_VER_KEY = 'vaultdrive_cache_version';
const CURRENT_CACHE_VERSION = '2'; // bump to bust stale/dummy cache on first load

class StorageProvider {
  constructor() {
    this._listeners   = [];
    this._syncPromise = null;

    // Initialise Wapka client
    const cfg = window.VaultConfig || {};
    this.wapka = new WapkaClient(
      cfg.WAPKA_API_KEY  || '',
      cfg.WAPKA_BASE_URL || 'https://api.wapka.org',
      cfg.WAPKA_DIR_ID   || '0'
    );

    // Bust stale / dummy data from older versions
    this._bustStaleCache();
  }

  /* ── Cache Version / Bust ─────────────────────────────── */

  _bustStaleCache() {
    const storedVer = localStorage.getItem(CACHE_VER_KEY);
    if (storedVer !== CURRENT_CACHE_VERSION) {
      // Clear old dummy localStorage data — real data comes from Wapka
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SYNC_TS_KEY);
      localStorage.setItem(CACHE_VER_KEY, CURRENT_CACHE_VERSION);
      this._writeCache([]);
    } else if (!localStorage.getItem(STORAGE_KEY)) {
      this._writeCache([]);
    }
  }

  /* ── Cache R/W ────────────────────────────────────────── */

  _readCache() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
    catch { return []; }
  }

  _writeCache(files) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
      this._notify();
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        // Drop dataUrls to reclaim space
        const slim = files.map(f => ({ ...f, dataUrl: null }));
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(slim)); this._notify(); } catch {}
      }
    }
  }

  _notify() { this._listeners.forEach(fn => fn()); }

  onChange(fn) {
    this._listeners.push(fn);
    return () => { this._listeners = this._listeners.filter(f => f !== fn); };
  }

  _isCacheStale() {
    const ts = parseInt(localStorage.getItem(SYNC_TS_KEY) || '0', 10);
    return (Date.now() - ts) > CACHE_TTL_MS;
  }

  _markSynced() { localStorage.setItem(SYNC_TS_KEY, String(Date.now())); }

  /* ── Wapka Sync ───────────────────────────────────────── */

  /**
   * Fetch file list from Wapka and merge with local metadata.
   * Always re-fetches on call — caller decides when to call this.
   */
  async syncFromWapka() {
    if (this._syncPromise) return this._syncPromise;
    this._syncPromise = this._doSync().finally(() => { this._syncPromise = null; });
    return this._syncPromise;
  }

  _emit(status, reason = '') {
    document.dispatchEvent(new CustomEvent('vaultdrive:sync', { detail: { status, reason } }));
  }

  async _doSync() {
    this._emit('syncing');
    try {
      // Detect file:// protocol early
      if (WapkaClient.isFileProtocol()) {
        throw new Error('PAGE_SERVED_AS_FILE');
      }

      const remoteRaw   = await this.wapka.listFiles();
      const remoteFiles = remoteRaw.map(r => WapkaClient.normalise(r));

      // Merge with local cache to preserve starred / deleted / dataUrl
      const local    = this._readCache();
      const localMap = new Map(local.map(f => [f.wapkaId || f.id, f]));

      const merged = remoteFiles.map(remote => {
        const cached = localMap.get(remote.wapkaId) || {};
        return {
          ...remote,
          starred:   cached.starred   !== undefined ? cached.starred   : false,
          deleted:   cached.deleted   !== undefined ? cached.deleted   : false,
          deletedAt: cached.deletedAt || null,
          dataUrl:   cached.dataUrl   || null,
        };
      });

      this._writeCache(merged);
      this._markSynced();
      this._emit('ok');
    } catch (err) {
      const reason = err.message || 'UNKNOWN';
      console.warn('[VaultDrive] Wapka sync failed:', reason);
      this._emit('offline', reason);
    }
  }

  /* ── CRUD ─────────────────────────────────────────────── */

  /**
   * Get filtered + sorted file list.
   * Triggers sync if cache is stale (> CACHE_TTL_MS).
   */
  async getFiles(filter = {}) {
    if (this._isCacheStale()) {
      // Sync in background — return current cache immediately so UI is instant
      this.syncFromWapka();
    }

    let files = this._readCache();

    // Category
    if (filter.category && filter.category !== 'all') {
      if (filter.category === 'starred') {
        files = files.filter(f => f.starred && !f.deleted);
      } else if (filter.category === 'trash') {
        files = files.filter(f => f.deleted);
      } else {
        files = files.filter(f => f.category === filter.category && !f.deleted);
      }
    } else {
      files = files.filter(f => !f.deleted);
    }

    // Search
    if (filter.search) {
      const q = filter.search.toLowerCase();
      files = files.filter(f =>
        f.name.toLowerCase().includes(q) ||
        (f.ext || '').toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q)
      );
    }

    // Type chip
    if (filter.type && filter.type !== 'all') {
      files = files.filter(f => f.category === filter.type);
    }

    // Sort
    const sortBy  = filter.sortBy  || 'date';
    const sortDir = filter.sortDir || 'desc';
    files.sort((a, b) => {
      let va, vb;
      if (sortBy === 'name') { va = (a.name || '').toLowerCase(); vb = (b.name || '').toLowerCase(); }
      if (sortBy === 'size') { va = a.size || 0;  vb = b.size || 0; }
      if (sortBy === 'date') { va = a.uploadedAt; vb = b.uploadedAt; }
      if (sortBy === 'type') { va = a.ext || '';  vb = b.ext || ''; }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1  : -1;
      return 0;
    });

    return files;
  }

  /** Get a single file by local id or wapkaId. */
  async getFile(id) {
    const files = this._readCache();
    return files.find(f => f.id === id || f.wapkaId === id) || null;
  }

  /**
   * Upload file to Wapka then cache the record.
   * metadata must include { _rawFile, name, ext, size, category, mimeType }
   * onProgress(percent) is called by XHR during upload.
   */
  async saveFile(metadata, onProgress = null) {
    const rawFile = metadata._rawFile;

    if (!rawFile) {
      return this._cacheLocalOnly(metadata);
    }

    try {
      const result = await this.wapka.uploadFile(rawFile, onProgress);

      const file = {
        id:            result.fileId || this._genId(),
        wapkaId:       result.fileId || null,
        wapkaUrl:      result.url    || null,
        name:          result.name   || rawFile.name,
        ext:           metadata.ext,
        size:          result.size   || rawFile.size,
        sizeFormatted: StorageProvider._fmt(result.size || rawFile.size),
        category:      metadata.category,
        mimeType:      result.mimeType || rawFile.type || '',
        uploadedAt:    new Date().toISOString(),
        starred:       false,
        deleted:       false,
        deletedAt:     null,
        dataUrl:       metadata.dataUrl || null,
        _source:       'wapka',
      };

      const files = this._readCache();
      files.unshift(file); // newest first
      this._writeCache(files);
      return file;

    } catch (err) {
      console.error('[VaultDrive] Upload failed:', err.message);
      this._emit('offline');
      throw err; // re-throw so UI can show error state
    }
  }

  _cacheLocalOnly(metadata) {
    const file = {
      id:            this._genId(),
      wapkaId:       null,
      wapkaUrl:      null,
      name:          metadata.name,
      ext:           (metadata.ext || '').toLowerCase(),
      size:          metadata.size,
      sizeFormatted: StorageProvider._fmt(metadata.size),
      category:      metadata.category,
      mimeType:      metadata.mimeType || '',
      dataUrl:       metadata.dataUrl  || null,
      uploadedAt:    new Date().toISOString(),
      starred:       false,
      deleted:       false,
      deletedAt:     null,
      _source:       'local',
    };
    const files = this._readCache();
    files.unshift(file);
    this._writeCache(files);
    return file;
  }

  /**
   * Update file metadata. If renaming a Wapka file, syncs to API.
   */
  async updateFile(id, updates) {
    const files = this._readCache();
    const idx   = files.findIndex(f => f.id === id || f.wapkaId === id);
    if (idx === -1) throw new Error('File not found.');

    const file = files[idx];
    if (updates.name && file.wapkaId && updates.name !== file.name) {
      try { await this.wapka.editFile(file.wapkaId, updates.name); }
      catch (e) { console.warn('[VaultDrive] Rename sync failed:', e.message); }
    }

    files[idx] = { ...file, ...updates, updatedAt: new Date().toISOString() };
    this._writeCache(files);
    return files[idx];
  }

  /** Soft-delete (local trash). */
  async deleteFile(id) {
    const files = this._readCache();
    const idx   = files.findIndex(f => f.id === id || f.wapkaId === id);
    if (idx === -1) throw new Error('File not found.');
    files[idx].deleted   = true;
    files[idx].deletedAt = new Date().toISOString();
    this._writeCache(files);
  }

  /** Hard-delete: remove from cache AND from Wapka. */
  async permanentDelete(id) {
    const files = this._readCache();
    const idx   = files.findIndex(f => f.id === id || f.wapkaId === id);
    if (idx === -1) return;
    const file = files[idx];
    if (file.wapkaId) {
      try { await this.wapka.deleteFile(file.wapkaId); }
      catch (e) { console.warn('[VaultDrive] Wapka delete failed:', e.message); }
    }
    files.splice(idx, 1);
    this._writeCache(files);
  }

  async restoreFile(id) {
    return this.updateFile(id, { deleted: false, deletedAt: null });
  }

  async bulkDelete(ids) {
    const files = this._readCache();
    const ts    = new Date().toISOString();
    ids.forEach(id => {
      const idx = files.findIndex(f => f.id === id || f.wapkaId === id);
      if (idx !== -1) { files[idx].deleted = true; files[idx].deletedAt = ts; }
    });
    this._writeCache(files);
  }

  async toggleStar(id) {
    const file = this._readCache().find(f => f.id === id || f.wapkaId === id);
    if (!file) throw new Error('File not found.');
    return this.updateFile(id, { starred: !file.starred });
  }

  /* ── Stats ────────────────────────────────────────────── */

  async getStats() {
    const files      = this._readCache().filter(f => !f.deleted);
    const used       = files.reduce((s, f) => s + (f.size || 0), 0);
    const byCategory = {};
    files.forEach(f => { byCategory[f.category] = (byCategory[f.category] || 0) + 1; });
    return {
      total:          files.length,
      used,
      usedFormatted:  StorageProvider._fmt(used),
      quota:          QUOTA_BYTES,
      quotaFormatted: StorageProvider._fmt(QUOTA_BYTES),
      percent:        Math.min(100, Math.round((used / QUOTA_BYTES) * 100)),
      free:           Math.max(0, QUOTA_BYTES - used),
      byCategory,
    };
  }

  async getRecentFiles(limit = 8) {
    return this._readCache()
      .filter(f => !f.deleted)
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
      .slice(0, limit);
  }

  /* ── Helpers ──────────────────────────────────────────── */

  _genId() { return `vd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; }

  static _fmt(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const u = ['B','KB','MB','GB','TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
  }

  formatBytes(bytes) { return StorageProvider._fmt(bytes); }

  static categorize(ext) {
    const e = (ext || '').toLowerCase().replace('.', '');
    const map = {
      image:   ['jpg','jpeg','png','gif','bmp','webp','svg','tiff','heic','raw','ico','avif'],
      video:   ['mp4','avi','mov','mkv','webm','flv','wmv','3gp','m4v','ogv'],
      audio:   ['mp3','wav','aac','flac','ogg','m4a','wma','opus','aiff'],
      doc:     ['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','odt','csv','rtf','pages','numbers','key','md','epub'],
      archive: ['zip','rar','7z','tar','gz','bz2','xz','dmg','iso'],
      code:    ['html','css','js','ts','py','php','json','xml','yaml','yml','sql','java','c','cpp','cs','go','rb','rs','sh','bat'],
    };
    for (const [cat, exts] of Object.entries(map)) { if (exts.includes(e)) return cat; }
    return 'other';
  }

  static badgeClass(category) {
    return { image:'badge-image', video:'badge-video', audio:'badge-audio', doc:'badge-doc', archive:'badge-archive', code:'badge-code', other:'badge-other' }[category] || 'badge-other';
  }

  static categoryLabel(category) {
    return { image:'Image', video:'Video', audio:'Audio', doc:'Document', archive:'Archive', code:'Code', other:'Other' }[category] || 'File';
  }

  static badgeLabel(ext) {
    if (ext === 'pdf')              return 'PDF';
    if (ext === 'doc' || ext === 'docx') return 'WORD';
    if (ext === 'xls' || ext === 'xlsx') return 'EXCEL';
    if (ext === 'ppt' || ext === 'pptx') return 'PPT';
    return (ext || '').toUpperCase().slice(0, 5);
  }
}

window.storage         = new StorageProvider();
window.StorageProvider = StorageProvider;
