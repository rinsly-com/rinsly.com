/**
 * What the entry dialog shows instead of the form while entries are not open (before the
 * opening, K4) or are closed (after 12 Apr 2027, or when the API answers closed/ended). Same
 * markup for both: a title, one CMS message and the terms link. No fields, no submit, no share
 * button, no fetch (Lawyer closed-state list, 15 Dec 2026).
 */
export function ContestClosedView({
  title,
  message,
  termsHref,
  termsLabel,
  gate,
}: {
  title: string
  message: string
  termsHref: string
  termsLabel: string
  gate: 'soon' | 'closed'
}) {
  return (
    <div role="status" data-testid="contest-closed" data-gate={gate}>
      <h2 id="contest-wizard-title">{title}</h2>
      <p className="whitespace-pre-line">{message}</p>
      {termsLabel ? (
        <p>
          <a href={termsHref} className="font-semibold underline">
            {termsLabel}
          </a>
        </p>
      ) : null}
    </div>
  )
}
