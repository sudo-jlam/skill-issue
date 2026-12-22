# Contributing

- Money is whole cents (int) everywhere. Only studio/money.py turns it into text.
- Read the time with clock.now(), never datetime.now(), so tests can set STUDIO_NOW.
- Every change to the data adds a line with store.log(). We answer complaints from that log.
- Every sentence a user reads is in studio/messages.py, in English and in French. STUDIO_LANG picks one.
- studio.json files in use must keep loading: new fields need a default.
