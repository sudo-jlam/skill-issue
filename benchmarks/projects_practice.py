"""Whole projects to improve /cook on. Never used for a published number: the frozen set is another one."""
TASKS = {
    "todo": dict(
        request="une app todolist moderne",
        facts="""
- I use it on my computer all day with the keyboard, and on my phone in bed at night to empty my head.
- I love the look of Material 3 Expressive on the new Pixel phones: big soft shapes, bold type, things that spring. Premium for me means it feels alive and precise when I touch it, not that it is dark or full of effects.
- I hate apps that look like a form: a field, a button "add", a grey list.
- Real examples of what I type: "appeler le dentiste demain 14h", "acheter du papier cadeau", "rendre le livre d'Ana vendredi".
- What I want to see first is today only: what I have to do today, with what is late on top. The rest is one gesture away.
- Finishing a task must feel good, a small reward each time, and a bigger one when the day is empty.
- I have two worlds, "perso" and "boulot", and never want to see them mixed.
- A task that is not done today moves to tomorrow only when I say so. Until then it stays, marked late, without shouting.
- No account, no cloud. French interface.
- What would disappoint me: something that looks like a school exercise.""",
    ),
    "fishing": dict(
        request="a small fishing game I can play in the browser",
        facts="""
- For my breaks at work, one minute a cast, one hand on the mouse or one thumb on the phone.
- It should feel like the fishing in Stardew Valley crossed with a calm lake at dawn: waiting, then ten seconds of tension.
- The tension: the fish pulls, I hold to reel in and let go when the line gets red. Holding too long breaks the line.
- Eight different fish, from common to one legendary that only comes at night. The time of day changes slowly while I play.
- I want an album where every fish I caught has its place, with its best size. It must still be there the next day.
- Look: flat paper cut-outs, layers of paper with soft shadows. I hate pixel art and I hate neon.
- Sound of water and a click of the reel. I must be able to mute it.
- What would disappoint me: catching a fish without having done anything, or buttons and menus everywhere.""",
    ),
    "piano": dict(
        request="a website for my piano lessons",
        facts="""
- My name is Hanne Vos. I teach at my home in Ghent, Sint-Amandsberg, since 2011. Adults only, mostly beginners who always wanted to play.
- People find me through a friend and look at my site on their phone. They should write to me for a first free lesson of 30 minutes: hanne@vospiano.example.
- What makes me different: you play a real piece from the first lesson, no scales for months. I say "hands first, notes later".
- 45 euros for 45 minutes. Tuesday to Friday, 10:00 to 20:00. No lessons in July.
- I love the site of a small Danish furniture maker: a lot of air, one warm wood colour, big quiet type. I hate music notes as decoration, black and white keys as a border, and stock photos of children.
- I speak plainly and a bit drily. Never "passion", never "journey".
- I have no photos yet. I have three sentences pupils wrote, I will send them later, so nothing must be made up.
- English only.
- What would disappoint me: a site that could be of any music school.""",
    ),
    "honey": dict(
        request="a page for the honey I sell",
        facts="""
- I am Tove Lind, eleven hives on the roof of an old brewery in Malmö. The honey is called Taklöv.
- Two honeys a year: spring, pale and mild, 95 kronor for 350 g; and late summer, dark, with linden and a little bitter, 120 kronor for 350 g. Late summer is sold out until August.
- You buy by coming to the brewery yard, Bragegatan 9, on Saturdays 10 to 13. Not when it rains. No shipping, no online shop, no reservations. Swish only, no cash and no cards.
- People see the address on the jar's label and scan a code: they are on their phone, often with the jar in front of them.
- They ask me each time: why did it go hard? It is real honey, put it in warm water, never above 40 degrees.
- I love old seed packets: one big drawing, strong lettering, two inks on cream paper. I hate cartoon bees, hexagon patterns and golden drips.
- Never write "liquid gold", "natural goodness" or "from our family to yours". It is only me.
- Swedish first, with English one tap away.
- No photos: draw something.
- What would disappoint me: that it looks like an online shop where you cannot buy.""",
    ),
    "parking": dict(
        request="a puzzle game about parking cars",
        facts="""
- For my son, he is six and cannot read yet, on my tablet in the back of the car. No words anywhere in the game.
- Not the one where you slide cars out of a jam. Here every car wants a place of its colour, and a car drives forward until something stops it. You tap a car, it goes. Order is the puzzle.
- Never stuck for good: one button takes back the last move, as often as he wants, and one starts the level again.
- No timer, no lives, no score, no "game over". When a level is done the cars honk one after the other and it goes on by itself.
- Twenty levels, the first three so easy that he learns by doing. Every level can be solved, for sure.
- He plays with the whole hand: big things to touch, and a second finger on the glass must not break anything.
- He loves the wooden toy cars he has: painted wood, round corners, small scratches, seen from right above. I hate shiny 3D mobile game looks and faces on cars.
- Works without internet. It opens where he stopped, and he can go back to a level he liked.
- Sound: soft wood sounds, and I must be able to turn it off, but he should not find that button by accident.
- What would disappoint me: that I have to explain it to him.""",
    ),
    "flat": dict(
        request="something to split costs with my flatmates",
        facts="""
- We are four: Ines, Marek, Jo and Sam. One tablet hangs in our kitchen, everybody uses the same one. No accounts, no phones, no internet.
- You come home with a bag and a receipt: who paid, how much, done, in ten seconds with one free hand.
- Everything is split by four, except: Sam does not drink, so wine and beer go by three. And somebody who is away for a week or more does not pay for food in that time.
- Cents: 10 euros by three must add up to 10 euros again. The odd cent goes to who paid.
- What I want to see on the wall is not a table: who should pay next. That is the one who is the most behind.
- Once a month we settle: the fewest transfers possible, everybody ticks theirs, then it starts from zero, and the old month can still be read.
- A mistake can be taken back or corrected, also days later. It shows who changed nothing, we trust each other, no history of edits.
- Look: like a kitchen: enamel, a bit of tomato red, big friendly numbers you read from the table. I hate finance apps, blue, and charts.
- Euros. English.
- What would disappoint me: that it feels like work, or like somebody is watching who owes what.""",
    ),
}
for name, task in TASKS.items():
    task.setdefault("checks", [{"name": f"wish {i + 1}", "how": line.strip("- ")} for i, line in enumerate(task["facts"].strip().splitlines())])
    task.setdefault("rubric", "A real direction that fits what the owner loves and avoids what they hate, a clear hierarchy, finished details, movement where it matters. A template look loses.")
