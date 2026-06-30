/**
 * VaultDrive — WapkaClient (Production)
 *
 * REST client for the Wapka Site API.
 * Tries multiple URL formats to find the working one for this account.
 * Handles CORS gracefully — detects file:// protocol and warns accordingly.
 */

class WapkaClient {
  constructor(apiKey, baseUrl = 'https://api.wapka.org', dirId = '0') {
    this.apiKey  = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.dirId   = dirId;

    // Candidate base URLs to try (Wapka has multiple API entry points)
    this._baseUrlCandidates = [
      'https://api.wapka.org',
      'https://wapka.org/api',
    ];
    this._workingBase = null; // set after first successful call
  }

  /* ── Protocol Check ───────────────────────────────────── */

  /**
   * Returns true if the page is served from file:// — fetch to external
   * APIs won't work in this mode due to browser CORS restrictions.
   */
  static isFileProtocol() {
    return window.location.protocol === 'file:';
  }

  /* ── Private Helpers ──────────────────────────────────── */

  _buildUrl(base, method, params = {}) {
    const qs = new URLSearchParams({ apikey: this.apiKey, ...params });
    return `${base}/${method}?${qs.toString()}`;
  }

  /**
   * Try each base URL candidate until one works.
   * Caches the working base for future requests.
   */
  async _tryGet(method, params = {}) {
    // If we already know which base works, use it directly
    if (this._workingBase) {
      return this._fetchJson(this._buildUrl(this._workingBase, method, params));
    }

    // Otherwise probe all candidates
    const errors = [];
    for (const base of this._baseUrlCandidates) {
      try {
        const result = await this._fetchJson(this._buildUrl(base, method, params));
        this._workingBase = base;        // cache on success
        this.baseUrl      = base;
        console.info(`[WapkaClient] Connected via: ${base}`);
        return result;
      } catch (err) {
        errors.push(`${base}: ${err.message}`);
      }
    }

    throw new Error(`All Wapka endpoints failed:\n${errors.join('\n')}`);
  }

  async _fetchJson(url) {
    let res;
    try {
      res = await fetch(url, {
        headers: { Accept: 'application/json' },
        mode: 'cors',
      });
    } catch (err) {
      // CORS or network failure
      if (err.message && err.message.toLowerCase().includes('cors')) {
        throw new Error('CORS_BLOCKED');
      }
      throw new Error(`Network: ${err.message}`);
    }

    // Handle non-JSON responses (login page redirect, 404, etc.)
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (res.status === 401 || res.status === 403) throw new Error('AUTH_FAILED');
      if (res.status === 404) throw new Error('ENDPOINT_NOT_FOUND');
      throw new Error(`HTTP_${res.status}`);
    }

    let json;
    try { json = await res.json(); }
    catch { throw new Error(`INVALID_JSON (status ${res.status})`); }

    if (json.ok === false) throw new Error(json.description || 'API_ERROR');
    return json;
  }

  async _get(method, params = {}) {
    return this._tryGet(method, params);
  }

  async _post(method, body = {}) {
    const base = this._workingBase || this.baseUrl;
    const url  = this._buildUrl(base, method);
    const form = new URLSearchParams({ apikey: this.apiKey, ...body });

    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        mode: 'cors',
      });
    } catch (err) {
      throw new Error(`Network [${method}]: ${err.message}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Non-JSON response [${method}] status=${res.status}`);
    }

    let json;
    try { json = await res.json(); }
    catch { throw new Error(`Invalid JSON [${method}]`); }

    if (json.ok === false) throw new Error(json.description || `Error: ${method}`);
    return json;
  }

  /* ── Public Methods ───────────────────────────────────── */

  uploadFile(file, onProgress = null, dirId = null) {
    return new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('apikey', this.apiKey);
      fd.append('dir',    dirId || this.dirId);
      fd.append('upload', file, file.name);

      const base = this._workingBase || this.baseUrl;
      const xhr  = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.min(95, Math.round((e.loaded / e.total) * 95)));
        }
      });

      xhr.addEventListener('load', () => {
        const ct = xhr.getResponseHeader('Content-Type') || '';
        if (!ct.includes('application/json')) {
          return reject(new Error(`Upload got non-JSON response (status ${xhr.status}). CORS may be blocking uploads.`));
        }
        let json;
        try { json = JSON.parse(xhr.responseText); }
        catch { return reject(new Error(`Invalid JSON from FileCreator`)); }

        if (json.ok === false) return reject(new Error(json.description || 'FileCreator failed'));
        if (onProgress) onProgress(100);
        resolve({
          ok:       true,
          fileId:   json.id       || json.file_id  || json.fileId  || null,
          url:      json.url      || json.file_url || json.link    || null,
          name:     json.name     || file.name,
          size:     json.size     || file.size,
          mimeType: json.mime     || json.type     || file.type    || '',
        });
      });

      xhr.addEventListener('error', () => reject(new Error('Network error during upload (CORS or connectivity issue)')));
      xhr.addEventListener('abort', () => reject(new Error('Upload aborted')));

      xhr.open('POST', `${base}/FileCreator`);
      xhr.send(fd);
    });
  }

  async listFiles(dirId = null) {
    // Read natively injected files from the DOM (if running via Wapka page builder)
    const dataBlock = document.getElementById('wapka-files');
    if (dataBlock && !dataBlock.textContent.includes(':filelist:')) {
      try {
        const parsed = JSON.parse(dataBlock.textContent);
        if (Array.isArray(parsed)) return parsed.filter(f => f !== null);
      } catch (e) {}
    }

    // Otherwise use the modern V1 REST API (works when hosted via File Manager)
    const res = await fetch(`https://api.wapka.org/v1/files?dir=${dirId || this.dirId}`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });
    
    if (!res.ok) throw new Error(`V1 API Error: ${res.status}`);
    const json = await res.json();
    return json.data || [];
  }

  async getFileInfo(fileId) {
    const json = await this._get('FileInfo', { id: fileId });
    return json.file || json.data || json;
  }

  async editFile(fileId, newName) {
    const res = await fetch(`https://api.wapka.org/v1/files/${fileId}`, {
      method: 'PATCH',
      headers: { 
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name: newName })
    });
    if (!res.ok) throw new Error(`V1 API Error: ${res.status}`);
    const json = await res.json();
    return json.data || {};
  }

  async deleteFile(fileId) {
    const res = await fetch(`https://api.wapka.org/v1/files/${fileId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${this.apiKey}` }
    });
    if (!res.ok && res.status !== 204) throw new Error(`V1 API Error: ${res.status}`);
    return true;
  }

  static normalise(raw) {
    let name = raw.full_name || raw.name || raw.filename || raw.file_name || 'unknown';
    // Wapka V1 separates name and extension
    if (raw.extension && !name.endsWith(`.${raw.extension}`)) {
      name = `${name}.${raw.extension}`;
    }
    const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
    const size = parseInt(raw.size || raw.file_size || 0, 10);

    const categoryMap = {
      image:   ['jpg','jpeg','png','gif','bmp','webp','svg','tiff','heic','raw','ico','avif'],
      video:   ['mp4','avi','mov','mkv','webm','flv','wmv','3gp','m4v','ogv'],
      audio:   ['mp3','wav','aac','flac','ogg','m4a','wma','opus','aiff'],
      doc:     ['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','odt','csv','rtf','pages','numbers','key','md','epub'],
      archive: ['zip','rar','7z','tar','gz','bz2','xz','dmg','iso'],
      code:    ['html','css','js','ts','py','php','json','xml','yaml','yml','sql','java','c','cpp','cs','go','rb','rs','sh','bat'],
    };
    let category = 'other';
    for (const [cat, exts] of Object.entries(categoryMap)) {
      if (exts.includes(ext)) { category = cat; break; }
    }

    return {
      id:            String(raw.id || raw.file_id || raw.fileId || `wk_${Date.now()}_${Math.random().toString(36).slice(2,6)}`),
      wapkaId:       String(raw.id || raw.file_id || raw.fileId || ''),
      wapkaUrl:      raw.cdn_url || raw.download_url || raw.url || raw.file_url || raw.link || null,
      name, ext, size,
      sizeFormatted: WapkaClient._fmt(size),
      category,
      mimeType:      raw.mime || raw.type || raw.mimeType || '',
      uploadedAt:    raw.date || raw.created_at || raw.uploadedAt || new Date().toISOString(),
      starred:   false,
      deleted:   false,
      deletedAt: null,
      dataUrl:   null,
      _source:   'wapka',
    };
  }

  static _fmt(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const u = ['B','KB','MB','GB','TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
  }

  /**
   * Diagnose connection issues. Returns { ok, error, isFileProtocol, details }
   */
  async diagnose() {
    const result = {
      isFileProtocol: WapkaClient.isFileProtocol(),
      apiKey:         this.apiKey ? `${this.apiKey.slice(0, 12)}…` : '(none)',
      workingBase:    null,
      error:          null,
      ok:             false,
    };

    if (result.isFileProtocol) {
      result.error = 'PAGE_SERVED_AS_FILE';
      return result;
    }

    try {
      await this.listFiles();
      result.ok          = true;
      result.workingBase = this._workingBase;
    } catch (err) {
      result.error = err.message;
    }

    return result;
  }
}

window.WapkaClient = WapkaClient;
