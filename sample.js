// The sample trip, so anyone can try the tool in one minute. All names and bills are made up.
// Author: Syed Ibrahim Quadri
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString();
const bill = (id, what, amount, paid_by, days) => ({ id, what, amount, paid_by, everyone: true, split_between: [], exact_shares: [], added: daysAgo(days) });
export const sampleTrip = () => ({
  id: 'sample', name: 'Goa trip', me: 'Kabir', people: ['Kabir', 'Riya', 'Arjun', 'Meera', 'Dev'], sample: true, payments: [],
  bills: [bill('s1', 'Airport cab', 1200, 'Riya', 3), bill('s2', 'Dinner at the beach', 3850, 'Kabir', 2), bill('s3', 'Scooter rent', 2400, 'Arjun', 2)]
});
// A finished trip, so the home screen also shows what "settled up" looks like.
export const sampleOld = () => ({
  id: 'sample2', name: 'Coorg weekend', me: 'Kabir', people: ['Kabir', 'Riya', 'Meera'], sample: true, ready: true,
  bills: [bill('c1', 'Homestay', 5400, 'Kabir', 34), bill('c2', 'Petrol', 1800, 'Kabir', 34)],
  payments: ['Riya', 'Meera'].map((from, i) => ({ from, to: 'Kabir', amount: 2400, marked: daysAgo(31 - i) }))
});
export const SAMPLE_NOTES = `[12/12, 9:14 am] Kabir: villa 18000 for 3 nights, i paid
[12/12, 9:20 am] Riya: cab from airport 1200 i paid
[12/12, 9:31 am] Arjun: petrol 900 + toll 240 maine diya
[13/12, 2:05 pm] Meera: lunch ka 2.4k mere card se gaya, dev wasn't there
[13/12, 6:40 pm] Kabir: water sports 1500 each for me, riya and arjun. i paid for all 3
[13/12, 9:12 pm] Dev: snacks maine liye, 600 or 700, check karna padega
[14/12, 11:02 am] Dev: dudhsagar jeep ride was so much fun 😂
[14/12, 1:15 pm] Arjun: my cousin still owes me 5000 for his phone
[14/12, 8:47 pm] Riya: kabir i sent you 3000 already`;

// The visitor was not on this made-up trip, so we show them an answer they can use.
export const SAMPLE_HINTS = [
  { match: /snack/i, text: 'Dev has not checked the amount yet.', later: 650 },
  { match: /jeep|ride/i, text: 'Dev paid. It was ₹4,000 at most.', payer: 'Dev', most: 4000, later: 3000 }
];

// What the live AI answered for these notes on 1 January 2027. Used only to jump to a later screen without waiting.
export const SAMPLE_ANSWER = {
 "bills": [
  {
   "what": "Villa",
   "quote": "villa 18000 for 3 nights, i paid",
   "currency": "INR",
   "sure": "sure",
   "check_why": "",
   "amount": 18000,
   "at_most": null,
   "paid_by": "Kabir",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": true,
   "split_between": [],
   "split_hint": [],
   "split_said": false,
   "same_as": null
  },
  {
   "what": "Cab from airport",
   "quote": "cab from airport 1200 i paid",
   "currency": "INR",
   "sure": "sure",
   "check_why": "",
   "amount": 1200,
   "at_most": null,
   "paid_by": "Riya",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": true,
   "split_between": [],
   "split_hint": [],
   "split_said": false,
   "same_as": "s1"
  },
  {
   "what": "Petrol",
   "quote": "petrol 900 + toll 240 maine diya",
   "currency": "INR",
   "sure": "sure",
   "check_why": "",
   "amount": 900,
   "at_most": null,
   "paid_by": "Arjun",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": true,
   "split_between": [],
   "split_hint": [],
   "split_said": false,
   "same_as": null
  },
  {
   "what": "Toll",
   "quote": "petrol 900 + toll 240 maine diya",
   "currency": "INR",
   "sure": "sure",
   "check_why": "",
   "amount": 240,
   "at_most": null,
   "paid_by": "Arjun",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": true,
   "split_between": [],
   "split_hint": [],
   "split_said": false,
   "same_as": null
  },
  {
   "what": "Lunch",
   "quote": "lunch ka 2.4k mere card se gaya, dev wasn't there",
   "currency": "INR",
   "sure": "sure",
   "check_why": "",
   "amount": 2400,
   "at_most": null,
   "paid_by": "Meera",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": false,
   "split_between": [
    "Kabir",
    "Riya",
    "Arjun",
    "Meera"
   ],
   "split_hint": [],
   "split_said": true,
   "same_as": null
  },
  {
   "what": "Water sports",
   "quote": "water sports 1500 each for me, riya and arjun. i paid for all 3",
   "currency": "INR",
   "sure": "check",
   "check_why": "This exact amount is not written in your notes.",
   "amount": 4500,
   "at_most": null,
   "paid_by": "Kabir",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": false,
   "split_between": [
    "Kabir",
    "Riya",
    "Arjun"
   ],
   "split_hint": [],
   "split_said": true,
   "same_as": null
  },
  {
   "what": "Snacks",
   "quote": "snacks maine liye, 600 or 700, check karna padega",
   "currency": "INR",
   "sure": "check",
   "check_why": "Amount is uncertain as 600 or 700.",
   "amount": null,
   "at_most": 700,
   "paid_by": "Dev",
   "paid_hint": null,
   "exact_shares": [],
   "everyone": true,
   "split_between": [],
   "split_hint": [],
   "split_said": false,
   "same_as": null
  }
 ],
 "already_sent": [
  {
   "from": "Riya",
   "to": "Kabir",
   "amount": 3000,
   "quote": "kabir i sent you 3000 already"
  }
 ],
 "missing": [
  {
   "what": "Dudhsagar jeep ride",
   "why": "The notes mention going on a jeep ride, but there is no cost or bill given.",
   "quote": "dudhsagar jeep ride was so much fun 😂"
  }
 ],
 "may_have_more": [],
 "left_out": [
  {
   "quote": "my cousin still owes me 5000 for his phone",
   "why": "This is a personal loan to a cousin, not a shared trip bill."
  }
 ],
 "new_names": []
};
