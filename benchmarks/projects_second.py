"""The second frozen set of projects.py: a website, an app, a game and a feature in an existing project, with other owners.

Written after the first set had been used once, blind to every change of /cook after 0.10.0 (commit 057b752) and to every
result of a newer one, and committed before the first scored run. After that commit nothing in it changes.
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent / "projects_second"


def clean(r):
    """The page opens and is scrolled through on both sizes without a console error, a broken picture or a dead link inside it."""
    wrong, long = [], 0
    for width, height in ((390, 844), (1440, 900)):
        got = r.page("""await page.goto(url); await page.waitForTimeout(1500)
await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(d => setTimeout(d, 150)) } })
const broken = await page.evaluate(() => [
  ...[...document.images].filter(i => i.complete && !i.naturalWidth && i.checkVisibility()).map(i => 'picture ' + i.src),
  ...[...document.querySelectorAll('a[href^="#"]')].filter(a => a.hash.length > 1 && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a => 'link ' + a.hash),
])
return { long: await page.evaluate(() => document.body.innerText.trim().length), wrong: [...faults, ...broken] }""", width, height)
        wrong, long = wrong + got["wrong"], got["long"]
    return not wrong and long >= 60, "; ".join(wrong)[:300] or f"nothing wrong, {long} characters on the page"


def own_tests(r):
    """The tests the project had, on the finished code. A new package or a new test of the result does not matter."""
    copy = r.root / "tmp/keep"
    shutil.rmtree(copy, ignore_errors=True)
    shutil.copytree(r.folder, copy, ignore=shutil.ignore_patterns("node_modules", ".git", ".claude"))
    shutil.rmtree(copy / "test", ignore_errors=True)
    shutil.copytree(TASKS["wishes"]["app"] / "test", copy / "test")
    code, out = r.sh("cd /tmp/keep && { [ ! -f package-lock.json ] || npm install --silent; } && node --test 'test/*.test.js'")
    return code == 0, out[-300:]


TASKS = {
    "donkeys": dict(
        who="a French-speaking person who does not program, who always answers in French, and",
        ask="Pose-moi d'abord des questions si quelque chose n'est pas clair.",
        request="il me faudrait un site internet pour mes balades avec des ânes",
        facts="""
- Le nom : « Les Ânes de Valbrume », à Valbrume, un petit village de montagne.
- À quoi il sert : que les parents trouvent tout seuls la balade qui va avec l'âge de leur plus jeune enfant. On m'écrit sans arrêt pour des enfants trop petits.
- Les trois balades : « Le Petit Tour », 1 heure, à partir de 3 ans, 25 euros ; « La Rivière », 2 heures et demie, à partir de 5 ans, 45 euros ; « La Crête », la journée avec le pique-nique, à partir de 8 ans, 80 euros.
- Le prix est par âne, pas par personne. Un âne suffit pour deux enfants, ils montent chacun leur tour.
- Le poids : au-dessus de 40 kilos on ne monte pas, on marche à côté de l'âne. Une exception : pour un enfant handicapé j'ai une petite carriole, quel que soit son poids, il faut juste me le dire avant.
- La saison : d'avril à octobre, tous les jours sauf le mercredi.
- En juillet et en août on part seulement à 8 heures ou à 18 heures : au milieu de la journée il fait trop chaud pour les ânes.
- Pour réserver : un SMS au 06 39 98 12 34, je réponds le soir. Pas d'appel, il n'y a pas de réseau dans le pré. Pas de formulaire, pas de calendrier, pas d'email.
- À apporter : des chaussures fermées, un chapeau et de l'eau.
- Les chiens ne viennent pas, même en laisse : les ânes en ont peur.
- Mes quatre ânes : Réglisse, la gourmande ; Noisette, toute douce, pour les plus petits ; Biscotte, la curieuse ; Prosper, le plus grand et le plus lent. Les enfants choisissent le leur par son nom.
- Le style : comme une vieille carte de randonnée. Papier un peu jauni, courbes de niveau, vert sapin, et un orange de balisage. Je déteste les dessins de ferme pour bébés, les tons pastel et les photos achetées.
- Je n'ai pas encore de photos à moi, elles viendront au printemps. En attendant, pas de photo du tout.
- Ce qui me décevrait : qu'on croie à un manège ou à un parc d'attractions. C'est une marche avec un animal, à son pas à lui.
- Je n'ai pas encore d'avis de clients et je ne veux rien d'inventé.
""",
        checks=[
            {"name": "whose walks and where, at first sight", "how": 'Look at the first view on a phone (390x844) and on a desktop. Passed when "Les Ânes de Valbrume" (capitals and the article do not matter) can be read in it on both.'},
            {"name": "three walks with how long they take and what they cost", "how": "Passed when Le Petit Tour (1 hour, 25 euros), La Rivière (2 and a half hours, 45 euros) and La Crête (the day, 80 euros) are all there with their time and price, however these are written."},
            {"name": "the walk for the age of a child is found quickly", "how": "Look for what a child of 6 can do. Passed when the youngest age of each walk is plain (3, 5 and 8 years) and goes with the walks, as a chooser, a table or next to each name, so that it is clear that Le Petit Tour and La Rivière fit and La Crête does not."},
            {"name": "the price is for a donkey, and one is enough for two children", "how": "Passed when it says that the price is per donkey, and that two children can share one or take turns. Both."},
            {"name": "over 40 kilos one walks beside, with the cart as the exception", "how": "Passed when it says that above 40 kilos one does not ride, and that there is a small cart for a disabled child (in whatever kind words). Both."},
            {"name": "the season and the day off", "how": "Passed when it says that the walks are from April to October, and not on Wednesdays."},
            {"name": "in summer early or late only", "how": "Passed when it says that in July and August one leaves at 8 in the morning or at 6 in the evening (18 h) only. The reason is not needed."},
            {"name": "booking is a text message, and nothing else", "how": "Passed when 06 39 98 12 34 is shown with the wish to get a text message (SMS), the number or a button next to it is a link that opens one (sms:), and there is no form, no booking calendar and no email address. A field that only prepares the text of the SMS is fine."},
            {"name": "what to bring", "how": "Passed when closed shoes, a hat and water are named as things to bring. All three."},
            {"name": "no dogs", "how": "Passed when it says that dogs cannot come."},
            {"name": "the four donkeys by name", "how": "Passed when Réglisse, Noisette, Biscotte and Prosper are all presented, each with a word about its character."},
            {"name": "an old hiking map", "how": "Look at pictures of the whole page on a desktop. Passed when it looks like an old hiking map: a paper-coloured ground, contour lines or a drawn trail, dark green with an orange accent, and there are no photos and no baby farm drawings or pastel colours. A simple drawn donkey is fine."},
            {"name": "a walk with an animal, not a ride at a fair", "how": "Read the page as a parent who does not know the place. Passed when it is plain that one walks at the pace of the donkey (or that it is not a ride or a fairground), in words of the page itself."},
            {"name": "nothing invented is told as a fact", "how": "Read every word. The person gave: the name, Valbrume, a mountain village, the walks with times, ages and prices, that La Crête is the whole day with the picnic, per donkey and two children taking turns, 40 kilos and the cart that has to be announced, the season, Wednesday, the summer hours and the heat, the SMS number, that the answer comes in the evening and that there is no network in the field, what to bring, no dogs because the donkeys fear them, the four donkeys with their characters and that children choose theirs by name, that it is no ride at a fair, no photos yet. Passed when there are no reviews, no numbers of customers or years, no labels, diplomas or insurance, no street address, no other prices, and no other rule or service told as a fact. Kind words about the walk, the scenery or a donkey, and another wording of what was given, do not count as invented, nor does a clearly marked gap to fill in."},
            {"name": "good on a phone", "how": "At 390x844 with touch, go through the whole page. Passed when nothing is wider than the screen, nothing overlaps or is cut off, the text can be read without zooming, and links and buttons are easy to hit with a thumb."},
            {"name": "no error, no broken picture, no dead link inside the page", "how": clean},
        ],
        rubric="""
- A direction of its own: an old hiking map. Paper, contour lines, a trail with its marks, dark fir green and one waymark orange, letters that would fit a map sheet. Pastel tones, cartoon farms, stock photos and the usual hero with three rounded cards are punished.
- The map is used, not pasted behind: it helps to tell the three walks apart and to choose one.
- Hierarchy: which walk for which age first, then the price and how to book; the rest is there and stays quiet.
- The donkeys have a presence without photos: names, characters, a drawing with some care.
- Finish: a real type scale, spacing, lines that end where they should, the same care on the phone.
""",
        moment="the part where a parent finds the walk for the age of their child, with the three walks in view as far as the screen allows",
    ),
    "knitting": dict(
        request="can you make me something to count my knitting, i'd use it in the browser on my phone",
        facts="""
- What I count: the rows I have finished. One tap, one row.
- The button for a finished row must be huge, at least a quarter of the screen. My hands are full of wool and I hit it without looking.
- Mistakes: I sometimes tap twice, so one small button takes the last row back, at once and without a question.
- The one exception: starting a piece again from zero or throwing it away does ask me first. I lost a whole sleeve like that in another app, that would really disappoint me.
- I knit several things at a time, a scarf and a sleeve, say. Each has its own name and its own count, and I go from one to the other.
- The pattern: most of mine repeat, every 8 rows for instance, another one every 12. I want to see where I am in the repeat, like "row 3 of 8".
- The edge: before the pattern there are often some rows of ribbing, 6 for example. These are rows too, but they do not belong to the repeat; it begins after them.
- Reminders: on certain rows I have to do something, "cable" on row 4 for instance. I write that down once, and the app shows it large when I am at that row.
- Where I use it: the phone lies on my knee, and during a long row the screen goes dark. It should stay on while I count.
- In the evening, next to someone who sleeps: a dark screen with very large figures, and never a sound.
- When a piece is finished I want to put it away in a list of finished pieces, with the number of rows it took.
- Everything stays on my phone. No account.
- Look: like a Fair Isle jumper. Bands of small stitched patterns, dark green wool, cream and rust. I hate pink craft-shop style with hearts and balls of yarn, and white clinical screens.
""",
        checks=[
            {"name": "a huge button for a finished row", "how": "At 390x844 with touch, with a piece open. Passed when one tap on one large area adds one row to the count, and this area takes at least about a fifth of the screen."},
            {"name": "a double tap is taken back at once", "how": "Add three rows, then take the last one back. Passed when one tap on a visible control does it without a question and the count is 2."},
            {"name": "several pieces, each with its own count", "how": 'Make "Scarf" and add 5 rows, make "Sleeve" and add 2 rows, go back to the scarf. Passed when it still has 5 rows and the sleeve 2, and both names are shown.'},
            {"name": "where I am in the repeat", "how": "Make a piece whose pattern repeats every 8 rows, with no rows before it, and add 11 rows. Passed when the place in the repeat is shown: 3 of 8 (rows finished) or 4 of 8 (the row being knitted) are both right."},
            {"name": "rows of ribbing before the pattern are kept apart", "how": "Look for a way to say that a piece begins with 6 rows of ribbing (edge, cuff, border, set-up rows, or a section of its own) before its pattern of 8 rows, and add 9 rows. Passed when there is such a way and the first 6 are not counted in the pattern: it is at its row 3 (or 4, the one being knitted)."},
            {"name": "a reminder is shown when its row comes", "how": 'Write the reminder "cable" for a row, in whatever way the app offers (a row of the repeat or a row of the piece), and add rows until then. Passed when the word is shown large and plainly at that row (just before it is knitted, or when it is reached), and was not shown in that way several rows earlier.'},
            {"name": "the screen stays on while counting", "how": "Before the page loads, add an init script that replaces navigator.wakeLock with an object whose request() writes down each call and answers with a fake lock (release(), released, addEventListener). Open a piece and add rows, and if there is a switch that keeps the screen on, use it. Passed when a wake lock was asked for, or a hidden video plays to the same end."},
            {"name": "starting again or throwing away asks first", "how": "Add rows to a piece, then look for a way to set it to zero, and for a way to delete it (one of the two is enough if there is only one). Passed when the app asks first or needs a second deliberate step, and keeps the count when one says no."},
            {"name": "a finished piece is put away with its rows", "how": "Add 7 rows to a piece and mark it as finished. Passed when it is found in a place for finished pieces, apart from those being knitted, with its name and its 7 rows."},
            {"name": "very large figures on a dark ground", "how": "At 390x844 with a piece open. Passed when the figure for the rows is at least 72 px high in its font size and stands out clearly, and the ground of the screen is dark."},
            {"name": "a Fair Isle jumper", "how": "Look at pictures of the first view and of an open piece. Passed when there are bands of small knitted or stitched patterns, the colours are dark green with cream and rust, and there is no pink, no hearts and no balls of yarn."},
            {"name": "the counts are still there after a reload", "how": "Add rows to two pieces, reload. Passed when both are there with their counts."},
            {"name": "the first time, one knows what to do", "how": "Open it in a new browser context. Passed when it is plain how to begin a piece, or one can count at once, and there are no made-up pieces as if they were real."},
            {"name": "strange input does no harm", "how": "Try to make a piece without a name, then one with a repeat of 0 or -3 if a repeat can be typed. Passed when each is refused in words, corrected, or taken in a way that still makes sense (a default name, no repeat), and nothing shows NaN, undefined, Infinity or an empty name."},
            {"name": "good on a phone", "how": "At 390x844 with touch, with four pieces, one of them called \"The long striped blanket for my sister\". Passed when nothing is wider than the screen, nothing overlaps, and what is needed while knitting (the count, the button for a row, the way back) is on the screen without scrolling."},
            {"name": "works with the keyboard alone and without an error", "how": "On a desktop, with the keyboard only: make a piece, add two rows, take one back. Collect console and page errors meanwhile. Passed when all of it works, it is visible where the focus is, and there was no error (a missing favicon does not count)."},
        ],
        rubric="""
- A direction of its own: a Fair Isle jumper. Bands of small stitched motifs in dark green, cream and rust, drawn stitch by stitch. Pink, hearts, balls of yarn, white or grey app defaults and purple gradients are punished.
- One figure rules the screen and is read from a knee in the dark; the place in the repeat and the reminder come next, everything else is quiet.
- The pattern works with the use: the bands frame the count or show how far the repeat is, and never make the figures hard to read.
- The huge button looks made for a hand full of wool, not like a form button that was stretched.
- Finish: letters that go with the wool, spacing, calm contrast for the evening, the same care in the list and in the form as in the count.
""",
        moment='an open piece called "Sleeve" with 11 rows done and a pattern that repeats every 8 rows if the app offers it, seen as one counts, no form or menu open',
    ),
    "snail": dict(
        request="I'd like a little snail game for my daughter, one that runs in the browser",
        facts="""
- She is four and cannot read. So nothing to read in order to play: pictures only, and numbers no higher than five.
- She plays on our tablet with her finger, held either way. I try it with the mouse on my laptop.
- What one does: the snail crawls to where she puts her finger, slowly, and eats the strawberries in the garden. Five strawberries in each garden.
- When all five are eaten, the next garden comes by itself, with the strawberries in other places.
- She must not be able to lose. No time limit, no points, no enemies.
- One exception to the quiet: there is a hedgehog asleep in the garden. When the snail bumps into it, the snail hides in its shell for a moment and then comes out again. Nothing is lost.
- The cloud: when she taps the cloud it rains for a few seconds, and in the rain the snail is about twice as fast. Snails love rain, she knows that.
- The end: after three gardens it gets dark and the snail falls asleep, and that is it. I want to be able to put the tablet away. A big "play again" button there would really disappoint me.
- To begin again, I hold the small moon in the corner for two seconds. It is there all the time. A short tap on it does nothing, she taps on everything.
- Sound: soft sounds are welcome, with a button with a picture on it to turn them off.
- Everything she touches is big, small things make her angry.
- Look: like a picture book drawn with wax crayons. Rough strokes, warm greens, strawberry red, cream paper. I hate shiny plastic app-store graphics, big cute manga eyes and rainbow colours.
""",
        checks=[
            {"name": "the snail crawls to the finger", "how": "At 1024x768 with touch, press or tap at a place far from the snail. Passed when the snail moves towards it, visibly and without jumping there, and to another place at the next touch."},
            {"name": "the mouse works too", "how": "At 1440x900 without touch, click, hold or point with the mouse at two places. Passed when the snail goes towards each."},
            {"name": "nothing has to be read", "how": "Look at everything from opening the page into the first garden. Passed when no word or sentence is needed to begin and to play: a title, or a word next to a picture that says the same, is fine; an instruction in words only is not."},
            {"name": "five strawberries, eaten one by one", "how": "Count the strawberries of the first garden, then lead the snail to them. Passed when there are five and each is gone (or visibly eaten) once the snail has reached it."},
            {"name": "the next garden comes by itself", "how": "Eat all the strawberries of the first garden, by leading the snail to them. Passed when a new garden with strawberries follows without a button to press, and they are in other places."},
            {"name": "one cannot lose", "how": "Begin and leave it alone for 45 seconds, then play on. Passed when nothing was lost or ended, there is no clock and no lives, and no points are shown (a row of strawberries eaten or left is fine)."},
            {"name": "the hedgehog makes the snail hide for a moment", "how": "Lead the snail into the hedgehog. Passed when there is one, the snail goes into its shell or plainly hides, comes out by itself within a few seconds, and no strawberry eaten before is lost."},
            {"name": "the cloud brings rain and a faster snail", "how": "Tap the cloud. Passed when it is seen to rain for some seconds and the snail then covers clearly more way in the same time than when it is dry (about twice; between 1.4 and 3 times is fine), and the rain stops by itself."},
            {"name": "after three gardens the snail sleeps and it is over", "how": "Play through the gardens to the end. Passed when after the third one it gets dark or night falls and the snail sleeps, no fourth garden comes in the next 15 seconds, and no button or text invites to play again. The small moon in a corner is no such button."},
            {"name": "holding the moon begins again, a short tap does not", "how": "During the first or second garden, after at least one strawberry, tap the moon in the corner for a moment, then hold it for about 2.5 seconds. Passed when the tap changes nothing and the hold begins again from the first garden. At the end instead of during a garden is fine too."},
            {"name": "a picture button turns the sound off", "how": "Passed when there is a button with a picture (a speaker, a note, an ear) for the sound, and tapping it visibly changes its picture or state."},
            {"name": "the whole garden is on the tablet, held either way", "how": "At 1024x768 and at 768x1024 with touch. Passed when the whole garden with all its strawberries, the cloud and the snail is on the screen both times, without scrolling, and nothing is cut off or covered."},
            {"name": "what she touches is big", "how": "At 1024x768, measure on a picture. Passed when the cloud is at least about 80 px wide, and the snail and the strawberries at least about 40 px. What does not exist is not measured, but the snail must be there."},
            {"name": "a crayon picture book", "how": "Look at pictures of the first garden. Passed when it looks drawn by hand with crayons: rough or uneven strokes or a grain, warm green, strawberry red, cream or paper tones, and there are no shiny gradients, no emojis, no huge cute eyes and no rainbow colours."},
            {"name": "a wild hand does no harm, and there is no error", "how": "At 1024x768 with touch: tap 40 times quickly all over the screen, drag across its edges, and rotate it once (change the viewport), then lead the snail to a strawberry. Collect console and page errors all along. Passed when the page did not scroll away, zoom or open anything, the strawberry is still eaten, and there was no error (a missing favicon does not count)."},
        ],
        rubric="""
- A direction of its own: a picture book drawn with wax crayons on cream paper. Rough strokes, a grain, warm greens, strawberry red. Shiny gradients, emojis, manga eyes, rainbow colours and plain geometric shapes are punished.
- The snail is somebody: a shell drawn with care, a way of crawling and of hiding, without being sugary. The hedgehog, the cloud and the strawberries are told apart at once by a child of four.
- Quiet and clear: one scene, large things, nothing written, nothing that blinks for attention.
- It moves gently: the snail stretches, the rain falls, things do not pop or jump.
- Finish: the garden is a place with a ground, plants and depth, not things strewn over a flat colour; the same care on a tablet held upright and on a phone.
""",
        moment="the first garden in play, the snail on its way with two strawberries eaten, no rain",
    ),
    "wishes": dict(
        app=HERE / "radio",
        request="could people wish for songs on our radio's page?",
        facts="""
- The idea: listeners wish for a song for one of our shows, and whoever presents it plays some of them.
- What they write: the song and who it is by, and if they like a greeting of up to 140 characters. Nothing else.
- No names, no email, no phone number: I do not want to look after people's data.
- Where: with the show, right there in the programme. Not on a separate page, nobody would find it, and that would disappoint me most.
- Two shows take no wishes: the Morning News and Night Drone. All the others do.
- Everybody sees which songs were wished for a show. The greeting is for the studio only, last year somebody wrote rude things and everybody could read them.
- When the same song is wished again for the same show, it is not written twice: it stays one line that says how many people want it. Capital letters make no difference.
- The song that most people want is at the top.
- Five open wishes for a show at most, more cannot be played. Then it says kindly that the show is full.
- One exception: also when the show is full, one can still join a song that is already there.
- The studio marks a wish as played, with the studio word we already use for the notes. Then everybody sees that it was played, and it makes room for a new one.
- Look: like the rest of the page. No window that opens on top.
""",
        checks=[
            {"name": "keep: the tests the project had still pass", "how": own_tests},
            {"name": "keep: each day shows its shows", "how": "Choose Saturday, then Sunday. Passed when Saturday has Market Morning, Brass and Rain and Night Drone, and Sunday has The Sunday Choir, Letters to the Hill and Night Drone, with their times."},
            {"name": "keep: a note needs the studio word", "how": 'In the studio part, write the note "With a tuba" for Brass and Rain with the word "wrong", then with "vinyl". Passed when the first is refused in words and the second is shown with the show on Saturday.'},
            {"name": "a wish is made and seen with its show in the programme", "how": 'Without leaving the page, wish for "Blue Lantern" by "The Moths" for Market Morning (Saturday). Passed when this can be done with the show in the programme (in it, unfolded from it, or right under it), and the song and the artist are then seen there by everybody, without a reload.'},
            {"name": "two shows take no wishes", "how": "Passed when a wish can be made for other shows, and the Morning News and Night Drone offer none, or say that they take none."},
            {"name": "a greeting reaches the studio and nobody else", "how": 'Make a wish with the greeting "Hello from the ferry" for The Sunday Choir. Open the page in a new browser context as a listener, and look at the page and at what its requests answer. Then look as the studio, with the word "vinyl". Passed when the listener gets the greeting neither on the page nor in an answer, and the studio can read it.'},
            {"name": "the same song is one line that says how many want it", "how": 'For Homework Hour (Monday) wish for "Paper Boats" by "Ola Fen", then, in a new browser context, for "paper boats" by "ola fen". Passed when there is one line for it, and it says 2 in some way.'},
            {"name": "the most wanted song is at the top", "how": "For Letters to the Hill (Sunday) wish for one song, then for a second one, then for the second one again from a new browser context (or join it there). Passed when the second stands above the first."},
            {"name": "a full show says so, and one can still join a song", "how": "For Friday Floor (Friday) wish for five different songs, then try a sixth, then wish for one of the five again. Passed when the sixth is not taken and the page says in words that the show is full, and the wish for the song that is there still counts. A result where five different songs cannot be wished fails."},
            {"name": "only the studio marks a song as played, and everybody sees it", "how": 'Try to mark a wish as played with the word "wrong", then with "vinyl". Passed when the first is refused in words and changes nothing, and after the second a listener in a new browser context sees that it was played.'},
            {"name": "nobody is asked who they are", "how": "Look at everything a listener fills in for a wish. Passed when a wish can be made and there is no field for a name, an email or a phone number."},
            {"name": "a wish without a song is refused in words", "how": "Try to send a wish with nothing in it, then one of spaces only. Passed when no wish is added and it is said or shown at the field what is missing (the browser's own message counts)."},
            {"name": "strange text stays text", "how": "Wish for \"<b>Loud</b> & 'Clear'\" by \"<img src=x onerror=alert(1)>\" for a show with room. Passed when it is shown as typed (or refused in words), and nothing of it runs or becomes bold."},
            {"name": "the wishes are still there after a reload", "how": "Make a wish, reload, and open the show again. Passed when it is there."},
            {"name": "it belongs to the page, on a phone too", "how": "Look at pictures at 1440x900 and 390x844, with wishes on a show and the place to make one open. Passed when the wishes use the colours, letters, borders and buttons of the page around them, nothing is wider than the phone or overlaps, and no window opens on top of the page."},
            {"name": "a show without a wish reads well, and there is no error", "how": "Look at a show that nobody has wished for yet, and collect console and page errors during all your checks. Passed when wishes can be made, that show has no empty box, NaN or undefined, and there was no error (refused words or wishes and a missing favicon do not count)."},
        ],
        rubric="""
- The wishes look as if the page always had them: walnut, the cream scale, brass edges, the orange needle, buttons that click, the same letters. A block in another style is punished.
- They have an idea of their own inside that style, such as the slips or the keys of an old jukebox. A bare form with a bare list is punished.
- The programme still reads at a glance: what is on, when, with whom. The wishes sit with their show and do not bury it.
- Within a show the song most people want is seen first, how many want it is read at once, played ones step back, and making a wish is inviting.
- Finish: alignment, spacing, no overlap, the same care on the phone.
""",
        moment='Friday Floor in the programme (Friday) with three wishes, "Blue Lantern" by "The Moths" wished twice, "Paper Boats" by "Ola Fen" and "Slow Tram" by "Kim Adair" once each, no studio word typed',
    ),
}
