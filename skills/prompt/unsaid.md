# What the user wants and does not say

People ask for what they will see. Each kind of project also has needs that nobody mentions and that hurt later. Find the kinds that fit, then add the 2 or 3 needs that matter most here, 3 in all. Each goes in twice: as a requirement, and as one line of what "done" means, with its check of the last column ("CPU and wakeups over one minute at rest, shown"). A requirement nobody checks is a wish. Leave the others out.

| Kind | Unsaid needs | A check |
|---|---|---|
| desktop widget, panel or browser extension, background service | reacts to events instead of asking every second; does nothing while hidden | wakeups and CPU at rest over one minute, before and after |
| website, public page | reads well on a phone; usable by keyboard and with good contrast; light images | screenshot at 360 px, an accessibility checker, the page weight |
| accounts, personal data | each person sees only their own data; secrets stay out of the code; login by a known library | a second account tries to read the first one's data and is refused |
| money, payments | amounts in whole cents; a retry never charges twice; test mode until the user says otherwise | a property test on totals; the same payment sent twice |
| stores something the user would miss | survives a crash; a way out (export) and back in; deleting can be undone; old data still opens | kill it while it saves, reopen; export then import |
| script or tool that changes files | shows what it will do first; never overwrites in silence; a second run does no harm | run it twice on a copy |
| scheduled job, bot, sync | says when it fails; retries with a limit; two runs at once do no harm | cut the network during a run |
| mobile app | works with a bad connection; asks for a permission only when it is needed; easy on the battery | plane mode; no work while in the background |
| calls a paid or AI service | the key stays on the server; a spending cap; a sane answer when the service fails | the call fails, the app still answers |
| library, public repository | existing users are not broken; install steps that work | the README steps from a clean folder |

- A need the project already meets, or the user ruled out, is not added.
- A small change gets one only when the change itself puts it at risk: a new timer in a widget, a new form with personal data.
- It is a requirement of the work, never a second feature: no dark mode, no statistics, no login that nobody asked for.
