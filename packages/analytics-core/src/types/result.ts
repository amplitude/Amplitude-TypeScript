import { Event } from './event/event';

export interface Result {
  event: Event;
  code: number;
  message: string;
  /**
   * Transport status codes in attempt order, only when retries are exhausted.
   * A zero means the SDK had no status code for that attempt.
   */
  statusCodes?: number[];
}
