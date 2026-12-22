# Contributing

- Amounts are whole cents (int) in the code and in the data. Only bakery/money.py reads and writes "12.50".
- The time comes from bakery/clock.py, never from datetime.now(), so that tests can set BAKERY_NOW.
- Whatever changes the data also writes a line with store.log(). When a customer disputes an order, we look there.
- Every sentence a person reads is in bakery/messages.py, in English and in French. BAKERY_LANG picks one.
- A refusal is a store.BakeryError: message on standard error, exit code 1, and nothing is saved.
- The shop's bakery.json must keep loading. A row written by an older version does not have your new field.
