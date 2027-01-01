// The sample trip, so anyone can try the tool in one minute. All names and bills are made up.
// Author: Syed Ibrahim Quadri
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString();
const bill = (id, what, amount, paid_by, days) => ({ id, what, amount, paid_by, everyone: true, split_between: [], exact_shares: [], added: daysAgo(days) });
export const sampleTrip = () => ({
  id: 'sample', name: 'Goa trip', me: 'Kabir', people: ['Kabir', 'Riya', 'Arjun', 'Meera', 'Dev'], sample: true, payments: [],
  bills: [bill('s1', 'Airport cab', 1200, 'Riya', 3), bill('s2', 'Dinner at the beach', 3850, 'Kabir', 2), bill('s3', 'Scooter rent', 2400, 'Arjun', 2)]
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
