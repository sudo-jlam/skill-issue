# Contributing

- Money is whole cents (int) everywhere. Only bikes/money.py turns it into text and back.
- Read the time with clock.now() or clock.today(), never datetime.now(), so tests can set BIKES_NOW.
- Parts enter and leave the shelf through stock.move() only, so that the card of a part always adds up to its stock.
- Every change to the data adds a line with store.log().
- A refusal is a store.ShopError: a sentence on standard error, exit code 1, and the data file stays as it was.
- Every sentence a user reads is in bikes/messages.py, in English and in French. BIKES_LANG picks one.
- bikes.json files in use must keep loading: new fields need a default.
