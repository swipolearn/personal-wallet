/**
 * VaultDrive — SearchEngine
 * Client-side file search with fuzzy matching, type filters, date ranges.
 */

class SearchEngine {
  constructor(storage) {
    this.storage = storage;
    this._debounceTimer = null;
  }

  /**
   * Search files with debounce
   * @param {string} query
   * @param {Object} filters
   * @param {Function} callback - receives results array
   */
  search(query, filters = {}, callback, delay = 200) {
    clearTimeout(this._debounceTimer);
    this._debounceTimer = setTimeout(async () => {
      const results = await this._executeSearch(query, filters);
      callback(results);
    }, delay);
  }

  async _executeSearch(query, filters) {
    const allFiles = await this.storage.getFiles({ category: 'all' });
    let results = allFiles;

    if (query && query.trim()) {
      const terms = query.toLowerCase().trim().split(/\s+/);
      results = results.filter(file => {
        const haystack = [
          file.name,
          file.ext,
          StorageProvider.categoryLabel(file.category),
          file.sizeFormatted,
        ].join(' ').toLowerCase();
        return terms.every(term => haystack.includes(term));
      });
    }

    // Type filter
    if (filters.type && filters.type !== 'all') {
      results = results.filter(f => f.category === filters.type);
    }

    // Date range filter
    if (filters.dateFrom) {
      const from = new Date(filters.dateFrom);
      results = results.filter(f => new Date(f.uploadedAt) >= from);
    }
    if (filters.dateTo) {
      const to = new Date(filters.dateTo);
      to.setHours(23, 59, 59, 999);
      results = results.filter(f => new Date(f.uploadedAt) <= to);
    }

    // Size filter
    if (filters.minSize) {
      results = results.filter(f => f.size >= filters.minSize);
    }
    if (filters.maxSize) {
      results = results.filter(f => f.size <= filters.maxSize);
    }

    // Score by relevance (exact name match scores higher)
    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      results.sort((a, b) => {
        const aExact = a.name.toLowerCase().startsWith(q) ? 2 : a.name.toLowerCase().includes(q) ? 1 : 0;
        const bExact = b.name.toLowerCase().startsWith(q) ? 2 : b.name.toLowerCase().includes(q) ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
        return new Date(b.uploadedAt) - new Date(a.uploadedAt);
      });
    }

    return results;
  }

  cancel() {
    clearTimeout(this._debounceTimer);
  }
}

window.SearchEngine = SearchEngine;
