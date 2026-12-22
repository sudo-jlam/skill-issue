# Contributing

- Money is whole cents (int) everywhere. Only rental/money.py reads it from text or turns it into text.
- Read the time with clock.now() or clock.today(), never from datetime, so tests can set RENTAL_NOW.
- Money that changes hands is a new line in "payments", written with payments.record(): positive when we receive it,
  negative when we hand it back. Lines already there are never changed or removed.
- Every change to the data adds a line with store.log(). That is how we settle arguments at the counter.
- Every sentence a user reads is in rental/messages.py, in English and in Spanish. RENTAL_LANG picks one.
- A refusal is a RentalError: its text goes to standard error, the exit code is 1 and nothing is saved.
- Days are written YYYY-MM-DD, in the data and on the screen.
- rental.json files in use must keep loading: new fields need a default.
