# Trip bill maker

By Syed Ibrahim Quadri. A student idea for Splitwise. Not made by Splitwise.

**For:** the friend who pays first on a trip with friends.
**Problem:** the total is not ready, so friends pay late.
**What it does:** you paste messy chats, notes or card bill lines. It makes one list of bills, asks about anything that is not clear, and gives one total for each friend, with the bills behind it.

## How it works

1. The app sends Google's Gemini your notes, who was on the trip, who you are, and the bills already added.
2. The AI sends back a fixed format: bills, money already paid back, things with no bill, lines left out.
3. Code checks the answer. Every bill must quote your exact words. An amount that is not in your words becomes a question.
4. Code does all the maths. The AI never does.
5. If the AI is down, a simple rule makes a list from the lines with numbers, and the app says so.

## What it never does

It never moves money, asks for payment details or messages anyone. Trips are saved only in your browser.

## Why AI

A simple rule can find the number in "lunch ka 2.4k mere card se gaya, dev wasn't there". It can't tell who paid, that Dev should not pay, that a bill was said twice, or that a jeep ride has no bill.

## Files

- `lib/ai.js`: the prompt, the answer format and the checks
- `lib/money.js`: the maths and the questions
- `api/read.js`: the server part that calls the AI
- `index.html`, `app.js`, `style.css`, `sample.js`: the screens

## Put it live

Import this repository in Vercel (no build step) and add the setting `GEMINI_API_KEY`.

## Test it

- `npm test`: checks the maths, the checks and the server, without the AI
- `CANNED=1 node tests/local.js`: opens the tool on your computer with a hand-written sample answer
- `node tests/live.js <site address>`: scores the live AI on 15 written cases
