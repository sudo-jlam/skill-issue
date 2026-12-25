# Contributing

- Money is whole cents (int) everywhere. Only rounds/money.py turns it into text and back.
- Read the time with clock.now() or clock.today(), never datetime.now(), so tests can set ROUNDS_NOW.
- What a customer owes is always ledger.owed(), counted from the cleanings and the payments. It is not kept anywhere.
- A text to a customer goes out through texts.send() only. The office phone picks them up from "texts" in the file.
- Every change to the data adds a line with store.log().
- A refusal is a store.RoundsError: a sentence on standard error, exit code 1, and the data file stays as it was.
- Every sentence a user or a customer reads is in rounds/messages.py, in English and in Spanish. ROUNDS_LANG picks one.
- rounds.json files in use must keep loading: new fields need a default.
