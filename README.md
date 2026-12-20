# SP Simulation

Open `index.html` directly in a modern browser. The dashboard runs locally without a build, login or network connection. Reloading restores the example. No data is stored between sessions.

Change the note terms and scenario date, then edit the basket. Quick uses only the selected prices and assumes no earlier knockout. Timeline checks eligible dates in order. Paste tab-separated closing prices into the first relevant cell, with one row per displayed date and one column per underlying. Leave out dates and column headers.

The initial example includes 11 weekday observations. Select **Try early KO** to see the final coupon and principal return. Select **Clear all** for a blank note or **Restore example** to start over.

## Scope

The model estimates contractual cash flows for an illustrative purchase at par. It excludes secondary-market valuation, intraday knock-ins, holiday calendars, settlement lags, tax, fees and currency conversion. See **Calculation assumptions** in the sidebar for the exact conventions. Check the issuing bank's terms before relying on a result.

The app uses classic deferred scripts so it can run from a local file. Keep `finance.js`, `app.js` and `style.css` beside `index.html`.
