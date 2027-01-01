// A hand-written AI answer for the sample notes. Used to test the screens and checks without the AI.
const b = (o) => ({ currency: 'INR', paid_by: null, everyone: true, split_between: [], split_said: false, exact_shares: [], sure: 'sure', check_why: '', same_as: null, ...o });
export const canned = {
  bills: [
    b({ what: 'Villa', amount: 18000, paid_by: 'Kabir', quote: 'villa 18000 for 3 nights, i paid' }),
    b({ what: 'Airport cab', amount: 1200, paid_by: 'Riya', quote: 'cab from airport 1200 i paid', same_as: 's1' }),
    b({ what: 'Petrol', amount: 900, paid_by: 'Arjun', quote: 'petrol 900 + toll 240 maine diya' }),
    b({ what: 'Toll', amount: 240, paid_by: 'Arjun', quote: 'petrol 900 + toll 240 maine diya' }),
    b({ what: 'Lunch', amount: 2400, paid_by: 'Meera', everyone: false, split_between: ['Kabir', 'Riya', 'Arjun', 'Meera'], split_said: true, quote: "lunch ka 2.4k mere card se gaya, dev wasn't there" }),
    b({ what: 'Water sports', amount: 4500, paid_by: 'Kabir', everyone: false, split_between: ['Kabir', 'Riya', 'Arjun'], split_said: true, sure: 'check', check_why: '1,500 each for 3 people makes 4,500.', quote: 'water sports 1500 each for me, riya and arjun. i paid for all 3' }),
    b({ what: 'Snacks', amount: null, at_most: 700, paid_by: 'Dev', sure: 'check', check_why: 'The notes say 600 or 700.', quote: 'snacks maine liye, 600 or 700, check karna padega' })
  ],
  already_sent: [{ from: 'Riya', to: 'Kabir', amount: 3000, quote: 'kabir i sent you 3000 already' }],
  missing: [{ what: 'Dudhsagar jeep ride', why: 'The notes talk about the ride, but give no amount.', quote: 'dudhsagar jeep ride was so much fun' }],
  left_out: [{ quote: 'my cousin still owes me 5000 for his phone', why: 'This is not a trip bill.' }],
  may_have_more: [],
  new_names: []
};
