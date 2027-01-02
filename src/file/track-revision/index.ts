/**
 * Track Revision module for WordprocessingML documents.
 *
 * Provides components for tracking changes in documents including insertions,
 * deletions, moves, and their associated metadata (author, date, id).
 *
 * Reference: http://officeopenxml.com/WPtrackChanges.php
 *
 * @module
 */
export * from "./track-revision-components/inserted-text-run";
export * from "./track-revision-components/deleted-text-run";
export * from "./track-revision-components/moved-text-run";
export * from "./track-revision-components/move-range";
export * from "./track-revision-components/inserted-table-row";
export * from "./track-revision-components/deleted-table-row";
export * from "./track-revision-components/inserted-table-cell";
export * from "./track-revision-components/deleted-table-cell";
export * from "./track-revision-components/cell-merge";
export type { IContentControlChange, IContentControlChanges } from "./track-revision-components/content-control-change";
