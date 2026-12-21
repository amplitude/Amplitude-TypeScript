import { Event } from './event/event';

export interface Result {
  event: Event;
  code: number;
  message: string;
  // if it failed on retries, this is the last HTTP status code received
  lastHttpStatusCode?: number;
}
