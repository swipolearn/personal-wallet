/**
 * VaultDrive — UploadManager (Production)
 *
 * Processes File objects: builds metadata, generates local preview dataUrl
 * for small media files, then passes _rawFile to StorageProvider.saveFile()
 * which uploads to Wapka via XHR with real progress tracking.
 */

class UploadManager {
  constructor(storage, onUploaded) {
    this.storage    = storage;
    this.onUploaded = onUploaded;
  }

  /**
   * Process an array of native File objects.
   * @param {File[]}   files
   * @param {Function} onProgress - (file, percent: 0-100)
   * @returns {Promise<Array<{success, file?, name?, error?}>>}
   */
  async processFiles(files, onProgress) {
    const results = [];
    for (const file of files) {
      try {
        const metadata = await this._buildMetadata(file, onProgress);
        const saved    = await this.storage.saveFile(metadata, (pct) => {
          if (onProgress) onProgress(file, pct);
        });
        results.push({ success: true, file: saved });
        if (this.onUploaded) this.onUploaded(saved);
      } catch (err) {
        // Signal 100% with error so progress bar shows failed state
        if (onProgress) onProgress(file, -1);
        results.push({ success: false, name: file.name, error: err.message });
      }
    }
    return results;
  }

  /**
   * Build metadata object. Attaches _rawFile for Wapka XHR upload.
   * For small image/audio/video files also generates a dataUrl preview.
   */
  _buildMetadata(file, onProgress) {
    return new Promise((resolve, reject) => {
      const ext      = file.name.includes('.')
        ? file.name.split('.').pop().toLowerCase()
        : '';
      const category = StorageProvider.categorize(ext);

      const makePreview = (category === 'image' || category === 'audio' || category === 'video')
        && file.size <= 8 * 1024 * 1024;

      const base = { _rawFile: file, name: file.name, ext, size: file.size, mimeType: file.type, category, dataUrl: null };

      if (makePreview) {
        if (onProgress) onProgress(file, 5);
        const reader = new FileReader();
        reader.onprogress = (e) => {
          if (e.lengthComputable && onProgress) onProgress(file, Math.round((e.loaded / e.total) * 15));
        };
        reader.onload  = (e) => resolve({ ...base, dataUrl: e.target.result });
        reader.onerror = () => resolve(base); // don't fail upload if preview read fails
        reader.readAsDataURL(file);
      } else {
        resolve(base);
      }
    });
  }

  /** Set up drag-and-drop on a zone element and the full document. */
  static setupDragDrop(zone, overlay, onFiles) {
    let dragCounter = 0;

    document.addEventListener('dragenter', (e) => { e.preventDefault(); dragCounter++; if (dragCounter === 1) overlay.classList.add('active'); });
    document.addEventListener('dragleave', ()  => { dragCounter--; if (dragCounter === 0) overlay.classList.remove('active'); });
    document.addEventListener('dragover',  (e) => { e.preventDefault(); });
    document.addEventListener('drop', (e) => {
      e.preventDefault(); dragCounter = 0; overlay.classList.remove('active');
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) onFiles(files);
    });

    if (zone) {
      zone.addEventListener('dragover',  () => zone.classList.add('drag-over'));
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
      zone.addEventListener('drop',      () => zone.classList.remove('drag-over'));
    }
  }
}

window.UploadManager = UploadManager;
