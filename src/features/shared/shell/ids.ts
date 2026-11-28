import { v7 } from 'uuid';

/** UUIDv7: sortable by creation time, yet neither guessable nor revealing a count. */
export function newId(): string {
  return v7();
}
