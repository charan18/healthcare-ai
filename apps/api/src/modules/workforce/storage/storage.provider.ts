/**
 * Storage provider port (hexagonal architecture).
 *
 * The API never embeds provider-specific URLs or paths in business
 * logic — it calls this interface and passes the opaque storageKey
 * through to the database. LocalStorageProvider backs the MVP;
 * S3/GCS adapters drop in without touching calling code.
 */
export interface StorageProvider {
  /**
   * Persists (or reserves) a file slot and returns the opaque storage key
   * that must be saved alongside the document metadata.
   */
  store(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
  }): Promise<{ storageKey: string }>;

  /** Removes the stored object. No-op when the key does not exist. */
  delete(storageKey: string): Promise<void>;

  /**
   * Returns a pre-signed or direct URL for download, or null when the
   * object cannot be resolved (e.g. in a test environment without assets).
   */
  getUrl(storageKey: string): Promise<string | null>;
}
