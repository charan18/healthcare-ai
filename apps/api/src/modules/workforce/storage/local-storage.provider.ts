import { BadRequestException, Injectable } from "@nestjs/common";

import type { StorageProvider } from "./storage.provider";

const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB MVP limit

/**
 * MVP StorageProvider that validates metadata and returns a deterministic
 * "local/" prefixed key. No real I/O is performed — binary payloads are
 * out of scope for the Sprint 4 MVP (a real S3/GCS adapter replaces this
 * without changing callers).
 */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  async store(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
  }): Promise<{ storageKey: string }> {
    if (!input.key || input.key.trim().length === 0) {
      throw new BadRequestException("Storage key must not be empty");
    }
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_SIZE_BYTES) {
      throw new BadRequestException(
        `File size must be between 1 byte and ${MAX_SIZE_BYTES / (1024 * 1024)} MB`,
      );
    }
    if (!input.contentType || input.contentType.trim().length === 0) {
      throw new BadRequestException("Content type must not be empty");
    }
    const storageKey = `local/${input.key}`;
    return { storageKey };
  }

  async delete(_storageKey: string): Promise<void> {
    // Local MVP: no-op — no real binary asset to remove.
  }

  async getUrl(storageKey: string): Promise<string | null> {
    // Local MVP: no real URL; callers treat null as "not available".
    return storageKey ? null : null;
  }
}
