# Trip bill maker

By Syed Ibrahim Quadri. A student idea for Splitwise. Not made by Splitwise.

**For:** the friend who pays first on a trip with friends.
**Problem:** the total is not ready, so friends pay late.
**Idea:** one missing bill should not stop everyone.
**What it does:** you paste messy chats, notes or card bill lines. The tool finds what is clear and what is still open. Then it shows who can pay now, how much is safe, and who should wait. It counts how many bills can be **fully paid** now, shows what closes the rest, and shows how many of the 7 days each bill has left. It also writes a short, kind message with the clear amounts. You copy it and post it in your group yourself, so you don't have to think about how to ask each friend. We think this makes asking easier. Tests with real people will show if it does.

## Why the "pay now" amount is safe

An open bill can only lower what its payer owes. For everyone else it can only add a little later. So friends who did not pay for an open bill can pay today's amount. If we know the most an open bill can be, its payer can also pay a safe part now.

It is safe for the bills the tool knows about. That is why it also asks who may still have bills to share. `tests/tool.test.js` checks this on 2,000 random trips.

## How it works

1. The app sends Google's Gemini your notes, who was on the trip, who you are, and the bills already added.
2. The AI sends back a fixed format: bills, the most an unclear bill can be, money already paid back, things with no bill, friends who say more bills are coming, lines left out.
3. Code checks the answer. Every bill must quote your exact words. An amount that is not in your words becomes a question.
4. Code does all the maths and finds the safe amounts. The AI never does.
5. If the AI is down, a simple rule makes a list from the lines with numbers, and the app says so.

## What it never does

It never moves money, asks for payment details or messages anyone. Trips are saved only in your browser.

## Why AI

A simple rule can find the number in "lunch ka 2.4k mere card se gaya, dev wasn't there". It can't tell who paid, that Dev should not pay, that a bill was said twice, or that a jeep ride has no bill.

## Files

- `lib/ai.js`: the prompt, the answer format and the checks
- `lib/money.js`: the maths and the questions
- `lib/message.js`: the ready message for the group
- `api/read.js`: the server part that calls the AI
- `index.html`, `app.js`, `icons.js`, `style.css`: the screens. On a laptop they show inside a phone, with the steps beside it
- `sample.js`: the made-up trip, and a saved AI answer for jumping to steps 3 to 5

## Put it live

Import this repository in Vercel (no build step) and add the setting `GEMINI_API_KEY`.

## Test it

- `node tests/version.js`: run it after changing a page file. It gives the files a new version, so a browser never mixes old and new ones
- `npm test`: checks the maths, the checks and the server, without the AI
- `CANNED=1 node tests/local.js`: opens the tool on your computer with a hand-written sample answer
- `node tests/live.js <site address>`: scores the live AI on 22 written cases
- `node tests/live.js rules`: scores the simple rule on the same cases, to compare

## What testing the live AI showed (1 January 2027)

First run: 16 written cases, and all 35 bills were right. They were too easy, so 10 harder notes were tried. 3 of the 10 went wrong:

| Notes | What the AI did wrong | What changed in the prompt |
|---|---|---|
| Two people paid parts of one room bill | It did not say who paid | One bill for each part |
| One ticket was cancelled and 600 came back | It kept the full amount | Take the refund off, and ask |
| "Dinner is my treat" | It split the dinner | A treat is left out |
| "Boat ride was 2000", nobody says who paid | It guessed that you paid (8 of 8 tries) | The AI must copy the words that show who paid. If there are none, the code asks you |

The fourth mistake came up in the second run, after the first three were fixed.

Second run, on 22 cases. The simple rule is the one the app uses when the AI is down:

| | AI | Simple rule, no AI |
|---|---|---|
| Right bills found | 44 of 44 | 32 of 44 |
| Notes read with no mistake | 21 of 22 | 1 of 22 |

Third run, after the fix for who paid: 22 of 22 notes and 44 of 44 bills were right. For 2 of the notes the AI did not answer at first, and read them right on a second try. "Nobody says who paid" was right in 6 of 6 tries that got an answer. Because the AI was sometimes busy, the app now waits 3 seconds and goes through the models once more before it uses the simple rule.

The prompt was changed after seeing these notes fail, so this is not proof for notes it has never seen. Tests with real people come next.

Busy test: the free Google AI plan has a limit on how many notes it reads in a minute. With 24 notes in about a minute, 4 got the simple list instead (one of them said the limit was used up). One note at a time usually took 1 to 4 seconds, but 15 to 22 seconds when Google was slow. So if a call is slow, the app now starts a second one beside it and uses the first answer.

Fourth run, after the second try was moved to a different model: 22 of 22 notes and 44 of 44 bills were right, one by one (`ONE=1`), all on the first try. 21 notes took 1 to 5 seconds. One took 11 seconds, because the first AI call failed and the second was slow, so the app now waits less after a failed call. The busy test was run again: the AI read 24 of 24 notes, each in under 5 seconds. The first model did not hit its limit this time, so the limit can still be reached.

These notes are now part of `tests/live.js`. All the cases were written by Claude, not taken from real users.
