/** A note as the API returns it. */
export interface Note {
  id: string;
  title: string;
  /** ISO 8601 timestamp of when the note was created. */
  createdAt: string;
}

/** Request body of `POST /notes`. */
export interface CreateNoteInput {
  title: string;
}
