import { Event } from './event/event';

export interface Result {
  event: Event;
  code: number;
  message: string;
  /**
   * Transport status codes for every attempt, from the first through the last.
   * Only present when retries are exhausted. Zero means no status was available.
   * The SDK-generated 500 in `code` is excluded.
   */
  statusCodesFromAttempts?: number[];
}
