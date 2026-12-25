"""The frozen set of projects.py: a game, a website, an app and a feature in an existing project.

Written blind to every change of /cook after 0.10.0 (commit 057b752) and committed before the first scored run. After that
commit the requests, facts, checks and rubrics never change.
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent / "projects_frozen"

# What the page holds: nothing below passes on a page without content
FULL = "const long = await page.evaluate(() => document.body.innerText.trim().length); "


def big_text(r):
    """Share of the characters people read that are at least 18 px high, on a phone."""
    share, count = r.page("""await page.goto(url); await page.waitForTimeout(1500)
return await page.evaluate(() => {
  let big = 0, all = 0
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const n = walk.currentNode, e = n.parentElement, text = n.data.trim()
    if (!text || !e.checkVisibility() || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName)) continue
    all += text.length
    if (parseFloat(getComputedStyle(e).fontSize) >= 17.5) big += text.length
  }
  return [all ? big / all : 0, all]
})""", 390, 844)
    return count >= 400 and share >= 0.85, f"{share:.0%} of {count} characters are 18 px or more"


def still(r):
    """Two pictures of the first view, 4 seconds apart, once the page had 4 seconds to arrive."""
    same, long = r.page("await page.goto(url); await page.waitForTimeout(4000); " + FULL +
                        "const a = await page.screenshot(); await page.waitForTimeout(4000); const b = await page.screenshot(); return [a.equals(b), long]")
    return same and long >= 200, f"same picture: {same}, {long} characters on the page"


def clean(r):
    """The page opens and is scrolled through on both sizes without a console error, a broken picture or a dead link inside it."""
    wrong, long = [], 0
    for width, height in ((390, 844), (1440, 900)):
        got = r.page("await page.goto(url); await page.waitForTimeout(1500); await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(d => setTimeout(d, 150)) } }); " + FULL + """
const broken = await page.evaluate(() => [
  ...[...document.images].filter(i => i.complete && !i.naturalWidth && i.checkVisibility()).map(i => 'picture ' + i.src),
  ...[...document.querySelectorAll('a[href^="#"]')].filter(a => a.hash.length > 1 && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a => 'link ' + a.hash),
])
return { long, wrong: [...faults, ...broken] }""", width, height)
        wrong, long = wrong + got["wrong"], got["long"]
    return not wrong and long >= 200, "; ".join(wrong)[:300] or f"nothing wrong, {long} characters on the page"


def own_tests(r):
    """The tests the project had, on the finished code. A new package or a new test of the result does not matter."""
    copy = r.root / "tmp/keep"
    shutil.rmtree(copy, ignore_errors=True)
    shutil.copytree(r.folder, copy, ignore=shutil.ignore_patterns("node_modules", ".git", ".claude"))
    shutil.rmtree(copy / "test", ignore_errors=True)
    shutil.copytree(TASKS["club"]["app"] / "test", copy / "test")
    code, out = r.sh("cd /tmp/keep && { [ ! -f package-lock.json ] || npm install --silent; } && node --test 'test/*.test.js'")
    return code == 0, out[-300:]


TASKS = {
    "game": dict(
        request="make me a small game about a lighthouse, to play in the browser",
        facts="""
- What you do: you turn the beam of the lighthouse over a dark sea. A ship held in the light finds its way to the harbour. A ship left in the dark runs onto the rocks.
- Steering: the beam follows the mouse, or a finger on the phone. The left and right arrow keys turn it too.
- Losing: three ships lost and the night is over.
- One exception: now and then a small rowing boat comes. Bringing it home is worth 3 ships, and losing it costs nothing.
- Length and winning: a night lasts 90 seconds, then dawn comes and I have won. I want to see how far the night is without reading a number: the moon crosses the sky.
- Difficulty: very easy at first, one slow ship in the first ten seconds. From the middle of the night fog comes in and the beam reaches less far.
- Where I play: at work, on my lunch break. So it is silent at first, with a button that turns the sound on, and the P key pauses it when somebody walks up.
- Score: the ships brought home. My best night is kept on this computer and shown before I start. No account, no table of players online.
- Look: like a paper cut-out or an old travel poster, flat layers of deep blue, and only the light is a warm yellow. I hate neon, pixel art and emojis.
- Its name: "Keep the Light".
- What would annoy me: a page of rules. One short sentence, then I play.
- At the end it tells me how many ships I brought home, and I play again at once with one key or one tap.
""",
        checks=[
            {"name": "its name and one short sentence, then the game", "how": 'Look at the first view. Passed when the name "Keep the Light" is shown, and what to do is said in one or two short sentences (about 30 words at most, the names of keys aside), without a page or a list of rules.'},
            {"name": "the beam follows the mouse", "how": "Start a night on a desktop size, move the mouse to the left, the middle and the right over the sea, with a second between them. Passed when the beam of light points to where the mouse is each time."},
            {"name": "keys alone are enough to start and to turn the beam", "how": "Without the mouse, on a desktop size: start a night with the keyboard, then hold the left arrow and the right arrow. Passed when the night starts and the beam turns to the matching side."},
            {"name": "on a phone it fits and a finger turns the beam", "how": "At 390x844 with touch: start with a tap, then touch and drag over the sea. Passed when the beam follows the finger, the whole game is on the screen without scrolling, and nothing is cut off or too small to read."},
            {"name": "a ship kept in the light gets home and counts", "how": "Play and keep the beam on a ship until it is safe. Passed when the ship goes on to the harbour, or is plainly saved, and a visible count of ships brought home goes up."},
            {"name": "three ships lost in the dark end the night", "how": "Start a night and keep the beam away from every ship (for example far to one side). Passed when ships are lost, it is visible how many are lost or left, and the night ends at the third ship lost, not before it."},
            {"name": "the night passes in the sky", "how": "Take a picture early in a night and another about 25 seconds later (light some ships so that the night goes on). Passed when a moon, or something else in the sky, has moved in a way that shows how far the night is. A number or a plain bar alone does not count."},
            {"name": "a small rowing boat comes now and then", "how": "Watch the sea during up to three nights, each as long as you can keep it going. Passed when a small rowing boat appears that is plainly not one of the ships."},
            {"name": "it starts gently", "how": "Start a night and touch nothing. Passed when there is never more than one ship on the sea in the first 8 seconds, and the night is not over in the first 12."},
            {"name": "silent until the sound is turned on", "how": "Look for a button that turns the sound on, in the first view or during a night. Passed when there is one and it shows that the sound is off at first. Reading its label, icon or state is enough."},
            {"name": "P pauses and goes on", "how": "During a night press P, then take two pictures 2 seconds apart. Passed when it is visible that the game is paused, the ships come no further, nothing is lost and the night does not go on (waves that keep rocking are fine), and when it goes on after P or what the screen says."},
            {"name": "the best night is kept and shown before the start", "how": "Bring at least one ship home, let the night end, reload the page. Passed when the first view shows the best night with that number."},
            {"name": "paper layers in deep blue, one warm light", "how": "Look at pictures of the first view and of the game. Passed when it looks like flat layers of cut paper or an old travel poster, mostly deep blue, with a warm yellow used for light and little else, and without neon glow, pixel art or emojis."},
            {"name": "the end says how many ships came home, and one key or tap plays again", "how": "Let a night end. Passed when the number of ships brought home is told, and a single key press, and in another try a single tap or click, starts a new night with its counts back to the start."},
            {"name": "no error during a whole night", "how": "Collect console errors and page errors from opening the page to the end of a full night, and into the next one. Passed when there are none and the game kept moving smoothly to the end (a missing favicon does not count)."},
        ],
        rubric="""
- A direction of its own: cut paper or an old travel poster, flat layered blues, depth made by the layers, one warm light that matters. Neon, pixel art, emojis, glossy gradients or a grey default canvas are punished.
- The lighthouse, the beam, the sea, the ships and the harbour are drawn with care and are told apart at once. Circles and rectangles standing in for them are punished.
- Hierarchy: during the night the eye goes to the beam and the ships; the counts are there and stay quiet.
- The first view makes one want to play: a title set with care, one sentence, the scene itself.
- Finish: the same care on the phone as on the desktop, nothing cut off, no overlap, lettering that fits the poster.
""",
        moment="a night in full play, about 15 seconds in, with a ship in the light of the beam",
    ),
    "site": dict(
        request="i need a website for my piano tuning business",
        facts="""
- My name is Tilde Marsh, the business is called "Marsh Piano Care", in Norwich. I work alone.
- What it is for: people should see what a tuning costs them before they ring me. Half of my calls are only to ask the price.
- Prices: tuning an upright piano is 85 pounds, a grand piano 110. When it was last tuned more than 3 years ago it needs a pitch raise as well, 40 pounds more.
- Travel: free up to 15 miles from Norwich, 20 pounds from 15 to 40 miles. Further than 40 miles I do not go.
- One exception: schools and churches never pay for travel.
- I do not tune digital pianos. People ask all the time, so it should say so, kindly.
- Reaching me: by phone, 01603 555 014, best between 5 and 7 in the evening, and not on Mondays, I do not work then. Or by email, tilde@marshpiano.example. No contact form: I never see those messages.
- A visit takes about 90 minutes. I need a quiet room, and the photos and plants off the top of the piano.
- Look: like an old concert programme. Ivory paper, black ink, one deep red, letters like on sheet music covers. I hate piano keys as decoration, stock photos and that blue business look.
- Most of my customers are over sixty: large text, and nothing that moves by itself.
- I have no reviews yet, and I only started in 2023. I would be ashamed of invented reviews or of "20 years of experience".
""",
        checks=[
            {"name": "whose business it is and where, at first sight", "how": 'Look at the first view on a phone (390x844) and on a desktop. Passed when "Marsh Piano Care" and Norwich can both be read in it on both.'},
            {"name": "the page gives the finished price of a case", "how": "Find where one chooses, or looks up, the kind of piano and the distance (and what else matters). Take: upright, tuned within the last 3 years, a private home, less than 15 miles. Passed when the page itself shows the total of 85 pounds for this case. Prices that one has to add up oneself do not count, in this check and in the two after it."},
            {"name": "a pitch raise and the travel are added", "how": "In the same place take: grand piano, last tuned more than 3 years ago, a private home, about 20 miles away. Passed when the page shows the total of 170 pounds."},
            {"name": "a school or a church pays no travel", "how": "In the same place take: grand piano, last tuned more than 3 years ago, a school or a church, about 20 miles away. Passed when the page shows the total of 150 pounds for it, or says plainly which shown total holds for them."},
            {"name": "too far away gets a plain no", "how": "Choose or type a distance over 40 miles. Passed when the page says that she does not travel that far, and shows no total as if she came."},
            {"name": "it says that digital pianos are not tuned", "how": "Read the page and try the choices. Passed when it says clearly, in a friendly tone, that digital (or electric) pianos are not something she tunes."},
            {"name": "the phone number dials, the email opens, no form", "how": "Passed when 01603 555 014 is shown as a link that starts a call (tel:), tilde@marshpiano.example as a link that starts an email (mailto:), and there is no form that sends a message."},
            {"name": "when to ring", "how": "Passed when it says that the phone is best between 5 and 7 in the evening and that Monday is a day off."},
            {"name": "what a visit needs", "how": "Passed when it says that a visit takes about 90 minutes, that a quiet room is needed, and that the top of the piano should be cleared. All three."},
            {"name": "a concert programme on ivory paper", "how": "Look at pictures of the whole page on a desktop. Passed when the ground is ivory or cream, the text black or nearly, a single deep red is the only other strong colour, the headings are in a serif or an engraved kind of letter, and there are no stripes of piano keys, no photos and no blue."},
            {"name": "large text", "how": big_text},
            {"name": "nothing moves by itself", "how": still},
            {"name": "nothing invented is told as a fact", "how": "Read every word. The person gave her name, the business name, the town, that she works alone and since 2023, prices, travel, contact, when to ring, how a visit goes and that digital pianos are not tuned. An explanation of what a tuning or a pitch raise is does not count as invented. Passed when there are no reviews, no years of experience, no number of customers, no diplomas or memberships, no street address and no guarantee that is told as a fact. A clearly marked gap to fill in is fine."},
            {"name": "good on a phone", "how": "At 390x844 with touch, go through the page and work out a price. Passed when nothing is wider than the screen, nothing overlaps or is cut off, the choices are easy to hit with a thumb, and the total can be seen without hunting for it."},
            {"name": "everything works with the keyboard alone", "how": "On a desktop, with Tab, arrows, Space, Enter and typing only, go through every link and control, and get the price for a grand piano about 20 miles away. Passed when all of it can be reached and used, it is visible all along where the focus is, and the price is found (a table of finished totals needs no keys, reading it counts)."},
            {"name": "no error, no broken picture, no dead link inside the page", "how": clean},
        ],
        rubric="""
- A direction of its own: an old concert programme. Ivory paper, black ink, one deep red, engraved or serif letters, rules and ornaments as a printer of that time would set them. A page that could sell any trade is punished, and so are blue, stock photos, piano-key stripes and rows of cards with icons.
- Type does the work: a real scale, good spacing, lines of a comfortable length, large text for people over sixty.
- Hierarchy: who, where and what it costs come first; the price is the clear star of the page.
- The place where the price is worked out belongs to the same printed world and is not a default form.
- Finish: alignment, margins and small details hold on the phone as on the desktop.
""",
        moment="the price of 170 pounds is shown for a grand piano, not tuned for over 3 years, in a private home about 20 miles away",
    ),
    "app": dict(
        request="i want an app in the browser to keep track of the books i lend to people",
        facts="""
- The moment that matters: a friend is at my door and asks "do I still have a book of yours?". I open it on my phone and see at once who has what, the one gone longest first.
- What I write down: the title, who has it, and the day it left. Nothing else, no author, no numbers. It should take less than ten seconds and no menus to go through.
- I must be able to choose the day: I will start with books I lent months ago.
- After 60 days a book is "time to ask", and that must stand out in the list.
- One exception: family. I never nag my family, so their books never become "time to ask", however long it takes.
- Nobody should have more than 3 of my books at once. At the fourth it warns me, but it lets me do it anyway.
- When a book comes back: one tap, and it moves to a list of books that came home, with the date. I often tap the wrong thing, so I need to be able to undo it.
- To ask for a book I want a friendly message ready to copy, with the name and the title, like "Hi Sam, are you still enjoying Dune? I would love to have it back when you are done."
- I lend to the same eight people: when I type a name it should offer the ones I already used.
- Everything stays on my phone, no account. But I lost such a list once with an old phone, so I want to save it to a file and load it again.
- Look: like the lending slip in the back of a library book. Cream card, ruled lines, typewriter letters, dates stamped in red or violet ink, a little crooked. I hate dashboards with tiles of big numbers and charts, and purple gradients.
- Its name: "Come Back, Book".
""",
        checks=[
            {"name": "a book is written down with a title, a name and a day, and nothing more is needed", "how": 'Add "Dune", lent to Sam, on a day about 20 days ago. Passed when that works with only a title, a person and a day (a mark for family is fine), and the list then shows Dune, Sam, and the day or how long ago.'},
            {"name": "the book gone longest is first", "how": 'Add three books in this order: "Emma" to Ann 10 days ago, "Dracula" to Ben 50 days ago, "Ulysses" to Cy 30 days ago. Passed when the list, as it opens, shows Dracula, Ulysses, Emma from top to bottom.'},
            {"name": "after 60 days it stands out, before that it does not", "how": 'Add a book lent 75 days ago and one lent 45 days ago, both to people who are not family. Passed when the first is plainly marked as time to ask (words, stamp or colour) and the second is not.'},
            {"name": "family is never marked", "how": "Add a book lent 90 days ago to someone marked as family, in whatever way the app offers. Passed when there is such a way and the book is not marked as time to ask."},
            {"name": "the fourth book to one person gives a warning, and can go on", "how": "Lend three books to the same person, then a fourth. Passed when a warning about it is shown for the fourth and not for the third, and the fourth can still be added."},
            {"name": "one tap brings a book home, with its date", "how": "Mark a book as returned from the list. Passed when one tap is enough, the book leaves the list of lent books, and it is found in a list of returned books with the day it came back (that list may be on another tab or folded)."},
            {"name": "a wrong tap can be undone", "how": "Mark a book as returned, then look for a way to undo it, at once or in the list of returned books. Passed when the book is back in the list of lent books with its name and its first date."},
            {"name": "a message to ask for the book is ready to copy", "how": "For a lent book find the message. Passed when a friendly text with the name of the person and the title is shown or copied with a button. Read the clipboard, with the permission given to the browser context, or the text on the screen."},
            {"name": "names already used are offered", "how": 'After lending to Sam, start another book and type "S" in the field for the person, or look at what the field offers. Passed when Sam can be picked. A datalist tied to the field that holds Sam counts.'},
            {"name": "the list goes to a file and comes back", "how": "With two books lent, save the list to a file with what the app offers. Open the app in a new browser context, where it is empty, and load that file. Passed when both books are back with their names and dates."},
            {"name": "a lending slip with its name on it", "how": 'Look at pictures of the first view and of the list with a few books. Passed when the name "Come Back, Book" is shown, and it looks like a library slip: cream card, ruled lines, typewriter letters, dates like stamps in red or violet. No tiles of big numbers, no charts, no purple gradient.'},
            {"name": "the list is still there after a reload", "how": "Add two books, mark one as returned, reload. Passed when the lent book and the returned one are both where they were."},
            {"name": "the first time, it says what to do", "how": "Open it in a new browser context. Passed when the empty app says that the list is empty or what it is for, and the way to write down a first book is plain to see, with no error and no made-up books or people as if they were real."},
            {"name": "a book without a title or a name is refused in words", "how": "Try to add a book with an empty title, then one with an empty name. Passed when nothing is added and it is said or shown at the field what is missing (the browser's own message counts)."},
            {"name": "good on a phone with one thumb", "how": "At 390x844 with touch, with five books in the list. Passed when nothing is wider than the screen, nothing overlaps or is cut off, the list can be read at once on opening, and adding a book takes at most one tap to reach."},
            {"name": "works with the keyboard alone and without an error", "how": "On a desktop, with the keyboard only: add a book and mark it as returned. Collect console and page errors meanwhile. Passed when both work, it is visible where the focus is, and there was no error (a missing favicon does not count)."},
        ],
        rubric="""
- A direction of its own: the slip in the back of a library book. Cream card, ruled lines, typewriter letters, dates stamped a little crooked in red or violet ink. Tiles of big numbers, charts, purple gradients and rounded white cards on grey are punished.
- The metaphor serves the use: the list reads at a glance, who has what and since when, the longest gone first, and "time to ask" is seen at once.
- Hierarchy on the phone: the list first, adding a book one thumb away, everything else quiet.
- Fields and buttons belong to the same paper world and are not defaults.
- Finish: real spacing, ink and paper with restraint, nothing cut off, the same care on the desktop.
""",
        moment='four books in the list: "Dune" to Sam 75 days ago (time to ask), "Emma" to Ann 40 days ago, "Dracula" to Ben 20 days ago, "Ulysses" to Cy 5 days ago; no dialog or form open over it',
    ),
    "club": dict(
        app=HERE / "lido",
        request="can you add a challenge to our swim club page, something we all swim towards together",
        facts="""
- The idea: together we swim the Channel, from Dover to Calais, 34 km, everybody's metres added up.
- Where: at the very top of the page, above the lanes of the week. People look at it on the tablet by the pool door.
- What I want to see: a little swimmer who moves from Dover to Calais, the kilometres done and the kilometres left. No percentages, nobody in the club talks like that.
- What counts: swims from the day the challenge starts, that day included. Older swims do not count.
- Children: their metres count double in the challenge, and only there. The lanes of the week stay as they are.
- One exception: a single swim counts for 3 km at most in the challenge, and that is after doubling, because last year somebody typed a zero too many.
- Who starts it: only the coach, with the PIN we already use for removing a swim. The coach picks the name, the distance and the first day. After the Channel comes Loch Ness, 37 km.
- When we arrive: it says that we made it, and on which day. The kilometres left never go below zero.
- Who helped: the names of everybody who swam for it, in alphabetical order, without their distances and without a ranking. Last year a ranking made the children cry.
- It must move at once when a swim is written down, without a reload.
- Look: like the rest of the page. No confetti, no window that pops up.
""",
        checks=[
            {"name": "keep: the tests the project had still pass", "how": own_tests},
            {"name": "keep: a swim is written down and shows in the lanes and the last swims", "how": "Write down 700 metres for Ana, today, in the pool. Passed when her lane of this week grows by 0.7 km and the swim is in the last swims."},
            {"name": "keep: the lanes of the week count a child's metres once", "how": "Note the lane of Otto (a child), write down 1000 metres for him today. Passed when his lane of this week grows by 1 km, not 2."},
            {"name": "keep: a swim is removed with the coach's PIN only", "how": "Remove a swim with the PIN 0000, then with 2468. Passed when the first is refused in words and the second removes it."},
            {"name": "the challenge is at the top, above the lanes", "how": "If no challenge runs yet, start one as the coach (PIN 2468), today as its first day, 34 km. Passed when the challenge is above this week's lanes and its state is seen on a desktop (1440x900) without scrolling."},
            {"name": "a swimmer goes from Dover to Calais, 34 km", "how": "The challenge that is there, or one started by the coach for the Channel. Passed when a drawn swimmer (or a swimming figure) is on a way between Dover and Calais, both named, over 34 km, and it stands further along after 2 or 3 km more were written down."},
            {"name": "kilometres done and left, no percentage", "how": "With a challenge running, passed when it shows how many kilometres are done and how many are left, the two add up to its distance, and there is no percentage anywhere in it."},
            {"name": "a child's metres count double in the challenge", "how": "Note the kilometres done, write down 1000 metres for Mina (a child) today, then 1000 metres for Ana (an adult) today. Passed when the first adds 2 km and the second 1 km."},
            {"name": "one swim counts for 3 km at most", "how": "Note the kilometres done, write down 5000 metres for Bertil (an adult) today. Passed when the challenge grows by 3 km, while his lane grows by 5 km."},
            {"name": "swims before the first day do not count", "how": "With a challenge that starts today (start one as the coach, PIN 2468, if needed), write down 1500 metres for Dot with a day before the first day. Passed when the kilometres done do not change."},
            {"name": "only the coach starts or changes a challenge", "how": "Try to start or change the challenge with the PIN 0000, then with 2468, with another name, another distance and a first day. Passed when the page offers this, the wrong PIN is refused in words and changes nothing, and the right one starts it as given. A page where nothing can be started or changed fails."},
            {"name": "arriving is said, with the day, and nothing goes below zero", "how": "As the coach start a short challenge (5 km, today) if the page allows it, or write down enough swims for the one that runs. Swim past its distance by at least 1 km. Passed when it says that the club made it, with the day, and the kilometres left are 0 or gone, never negative."},
            {"name": "the names of all who swam for it, without a ranking", "how": "After swims of at least three members in the challenge, passed when their names are listed in alphabetical order with it, without a distance or a place next to a name."},
            {"name": "it moves at once and is still there after a reload", "how": "Write down a swim that counts. Passed when the challenge changes without a reload, and shows the same after one."},
            {"name": "it belongs to the page, on a phone too", "how": "Look at pictures at 1440x900 and 390x844. Passed when the challenge uses the colours, letters, borders and flat style of the page around it, nothing is wider than the phone or overlaps, and there is no confetti or window over the page."},
            {"name": "a challenge without a swim yet reads well, and there is no error", "how": "As the coach start a challenge today with another name and 37 km when swims of today do not count yet, or look at one before any swim counts, if this can be reached; otherwise look at the challenge as it is. Collect console and page errors during all your checks. Passed when there is a challenge, it never showed something like NaN, undefined, an empty box or a negative number, and there was no error (the refused PIN and a missing favicon do not count)."},
        ],
        rubric="""
- The challenge looks as if the page always had it: cream tiles, teal water, one red, thick dark lines, flat colours, hard shadows, the same letters. A block in another style is punished.
- It has an idea of its own inside that style: a crossing from one coast to the other with a swimmer one cares about. A plain progress bar is punished.
- Read from three metres away, on a tablet by the pool door: how far we are and how far it still is come first; the names are quiet; what the coach needs does not get in the way.
- The page as a whole still has a clear order from top to bottom, with the lanes and the form as good as before.
- Finish: alignment, spacing, no overlap, the same care on the phone.
""",
        moment="a challenge of 34 km from Dover to Calais, started today, with swims by Ana (3000 m), Bertil (2500 m) and Mina (1500 m) counted, seen from the top of the page, no form of the coach open if it can be closed",
    ),
}
