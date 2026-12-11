export interface PageTrackingOptions {
  trackOn?: PageTrackingTrackOn;
  trackHistoryChanges?: PageTrackingHistoryChanges;
  /** Include URL changes made by history.replaceState in page view tracking. Defaults to false. */
  trackReplaceState?: boolean;
  eventType?: string;
  pageCounter?: number;
}

export type PageTrackingTrackOn = 'attribution' | (() => boolean);

export type PageTrackingHistoryChanges = 'all' | 'pathOnly';
