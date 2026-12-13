/** Opens the contest entry dialog. The form is not a section on the page. */
export const CONTEST_ENTRY_EVENT = 'contest-entry-open'

/**
 * The entry dialog closed. The page lens sits back on the last pointer
 * position: closing restores focus to Doe mee, and following that focus
 * parks the blob on the button.
 */
export const CONTEST_LENS_GRAB_EVENT = 'contest-lens-grab'

export function openContestEntry(): void {
  window.dispatchEvent(new Event(CONTEST_ENTRY_EVENT))
}
