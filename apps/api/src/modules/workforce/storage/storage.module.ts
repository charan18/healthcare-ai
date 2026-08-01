import { Module } from "@nestjs/common";

import { LocalStorageProvider } from "./local-storage.provider";
import { STORAGE_PROVIDER } from "./storage.constants";

/**
 * Provides the StorageProvider port backed by LocalStorageProvider for the
 * Sprint 4 MVP. Replace the useClass binding to swap in S3/GCS without
 * touching any consuming code.
 */
@Module({
  providers: [
    { provide: STORAGE_PROVIDER, useClass: LocalStorageProvider },
    LocalStorageProvider,
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
