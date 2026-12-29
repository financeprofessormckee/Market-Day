/* Practice only. Each route and best score is checked by tests/model-tests.cjs. */
(function (root, factory) {
  var lessons = factory();
  if (typeof module === 'object' && module.exports) module.exports = lessons;
  else root.MarketLadder = lessons;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function fish(qty) { return { good: 'fish', qty: qty }; }
  function bread(qty) { return { good: 'bread', qty: qty }; }
  function salt(qty) { return { good: 'salt', qty: qty }; }
  function wool(qty) { return { good: 'wool', qty: qty }; }
  function stall(name, give, get, times) {
    return { id: name.toLowerCase(), name: name, give: give, get: get, times: times };
  }

  return [
    {
      id: 'lesson-1', title: 'Fresh Bread', group: 'First trades',
      home: 'fish', start: { fish: 3 }, best: 5, trap: 3,
      note: 'Can you turn a little bread into a few extra fish?',
      stalls: [
        stall('Baker', fish(1), bread(2), 1),
        stall('Cook', bread(2), fish(3), 1)
      ],
      line: ['baker', 'cook'],
      why: 'Keeping your starting fish leaves you with 3. The bread costs 1 fish and sells for 3, so you gain 2 and finish with 5.'
    },
    {
      id: 'lesson-2', title: 'Salt Again', group: 'First trades',
      home: 'fish', start: { fish: 3 }, best: 7, trap: 5,
      note: 'How much can you earn before the stalls run out?',
      stalls: [
        stall('Salter', fish(2), salt(3), 2),
        stall('Pickler', salt(3), fish(4), 2)
      ],
      line: ['salter', 'pickler', 'salter', 'pickler'],
      why: 'One round leaves you with 5 fish, but both traders still have stock. Each round earns 2 fish, so a second round brings you to 7.'
    },
    {
      id: 'lesson-3', title: 'Five Loaves', group: 'First trades',
      home: 'fish', start: { fish: 4 }, best: 7, trap: 5,
      note: 'Can you fill the biggest order with the bread on offer?',
      stalls: [
        stall('Baker', fish(1), bread(2), 1),
        stall('Grocer', fish(2), bread(3), 1),
        stall('Cook', bread(2), fish(2), 1),
        stall('Innkeeper', bread(5), fish(6), 1)
      ],
      line: ['baker', 'grocer', 'innkeeper'],
      why: 'Selling the Baker\'s two loaves to the Cook earns 1 fish but leaves too little bread for the Innkeeper. Buying all five loaves costs 3 fish and earns 6 back, bringing you to 7.'
    },
    {
      id: 'lesson-4', title: 'The Last Fleece', group: 'First trades',
      home: 'fish', start: { fish: 4 }, best: 10, trap: 9,
      note: 'How much wool can you sell at a good price?',
      stalls: [
        stall('Shepherd', fish(2), wool(2), 3),
        stall('Weaver', wool(2), fish(5), 2),
        stall('Spinner', wool(4), fish(6), 1)
      ],
      line: ['shepherd', 'weaver', 'shepherd', 'weaver'],
      why: 'Buying all three lots and selling to both buyers leaves you with 9 fish. The Weaver pays more per lot, so selling two lots there and stopping when the Weaver sells out leaves you with 10.'
    }
  ];
});
