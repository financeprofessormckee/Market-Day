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
    },
    {
      id: 'lesson-5', title: 'Two Buyers', group: 'Choosing a route',
      home: 'fish', start: { fish: 4 }, best: 10, trap: 9,
      note: 'Can two small orders bring in as many fish as one large order?',
      stalls: [
        stall('Baker', fish(2), bread(4), 1),
        stall('Cook', bread(3), fish(4), 2),
        stall('Miller', fish(1), bread(2), 1),
        stall('Innkeeper', bread(6), fish(9), 1)
      ],
      line: ['baker', 'miller', 'innkeeper'],
      why: 'The Cook pays 8 fish for all 6 loaves over two trades. Saving those loaves for the Innkeeper earns 9 fish, bringing your total to 10.'
    },
    {
      id: 'lesson-6', title: 'The Scenic Route', group: 'Choosing a route',
      home: 'fish', start: { fish: 5 }, best: 10, trap: 8,
      note: 'Can you find a better deal than the first offer of fish?',
      stalls: [
        stall('Salter', fish(3), salt(4), 1),
        stall('Cook', salt(2), fish(3), 2),
        stall('Weaver', wool(2), fish(8), 1),
        stall('Dyer', salt(4), wool(2), 1)
      ],
      line: ['salter', 'dyer', 'weaver'],
      why: 'Selling all the salt to the Cook brings in 6 fish. Trading it for wool first brings in 8 fish, so you finish with 10.'
    },
    {
      id: 'lesson-7', title: 'Every Last Strand', group: 'Choosing a route',
      home: 'fish', start: { fish: 6 }, best: 12, trap: 11,
      note: 'Can you find a buyer for every bit of wool?',
      stalls: [
        stall('Shepherd', fish(4), wool(8), 1),
        stall('Tailor', wool(8), fish(9), 1),
        stall('Weaver', wool(3), fish(4), 2),
        stall('Knitter', wool(2), fish(2), 1)
      ],
      line: ['shepherd', 'weaver', 'weaver', 'knitter'],
      why: 'The Tailor offers 9 fish for the whole bundle. The Weaver pays 8 fish for 6 wool, and the Knitter pays another 2 for the leftover wool, bringing your total to 12.'
    },
    {
      id: 'lesson-8', title: 'One Fish Short', group: 'Choosing a route',
      home: 'fish', start: { fish: 4 }, best: 13, trap: 8,
      note: 'Can you earn enough to afford the priciest trade in the market?',
      stalls: [
        stall('Shepherd', fish(8), wool(4), 1),
        stall('Salter', fish(2), salt(3), 2),
        stall('Merchant', salt(6), fish(7), 1),
        stall('Tailor', wool(4), fish(13), 1),
        stall('Cook', salt(3), fish(4), 2)
      ],
      line: ['salter', 'cook', 'salter', 'cook', 'shepherd', 'tailor'],
      why: 'The Merchant leaves you with 7 fish, one short of the Shepherd’s price. Selling twice to the Cook gets you to 8 fish, enough to buy the wool and finish with 13.'
    },
    {
      id: 'lesson-9', title: 'Room for Seconds', group: 'Packing the basket',
      home: 'fish', start: { fish: 4 }, cap: 4, best: 7, trap: 6,
      note: 'Can you earn fish from both purchases with just 4 basket spaces? Fish take no space.',
      stalls: [
        stall('Baker', fish(2), bread(3), 1),
        stall('Salter', fish(2), salt(2), 1),
        stall('Cook', bread(3), fish(4), 1),
        stall('Fisher', salt(2), fish(3), 1)
      ],
      line: ['baker', 'cook', 'salter', 'fisher'],
      why: 'You can afford both purchases, but carrying them together takes 5 spaces. Selling either lot before buying the other lets you earn 3 extra fish.'
    },
    {
      id: 'lesson-10', title: 'Pack It Small', group: 'Packing the basket',
      home: 'fish', start: { fish: 4 }, cap: 5, best: 8, trap: 6,
      note: 'How can you carry the value of two loads of wool in 5 basket spaces?',
      stalls: [
        stall('Shepherd', fish(2), wool(4), 2),
        stall('Weaver', wool(4), fish(3), 2),
        stall('Salter', wool(4), salt(1), 2),
        stall('Fishmonger', salt(2), fish(8), 1)
      ],
      line: ['shepherd', 'salter', 'shepherd', 'salter', 'fishmonger'],
      why: 'Selling both wool loads directly brings back 6 fish. Trading the first load for 1 salt leaves exactly 4 spaces for the next load, and the two salt together fetch 8 fish.'
    },
    {
      id: 'lesson-11', title: 'One Loaf Left', group: 'Packing the basket',
      home: 'fish', start: { fish: 3 }, cap: 5, best: 9, trap: 6,
      note: 'With 5 basket spaces, which bread buyer leaves you ready for the next purchase?',
      stalls: [
        stall('Baker', fish(2), bread(4), 1),
        stall('Cook', bread(3), fish(5), 1),
        stall('Innkeeper', bread(4), fish(4), 1),
        stall('Shepherd', fish(5), wool(5), 1),
        stall('Weaver', wool(5), fish(9), 1)
      ],
      line: ['baker', 'innkeeper', 'shepherd', 'weaver'],
      why: 'The Cook pays more but leaves one loaf that blocks the wool purchase, so you finish with 6 fish. The Innkeeper takes every loaf, leaving enough fish and space to finish with 9.'
    },
    {
      id: 'lesson-12', title: 'A Salty Detour', group: 'Packing the basket',
      home: 'fish', start: { fish: 5 }, cap: 6, best: 13, trap: 12,
      note: 'When can you fit a trip to the Salter into a basket with 6 spaces?',
      stalls: [
        stall('Baker', fish(3), bread(6), 1),
        stall('Salter', fish(2), salt(5), 1),
        stall('Weaver', bread(6), wool(1), 1),
        stall('Cook', salt(3), fish(6), 2),
        stall('Chandler', wool(1), salt(2), 1),
        stall('Fishmonger', salt(4), fish(7), 1)
      ],
      line: ['baker', 'weaver', 'salter', 'cook', 'chandler', 'fishmonger'],
      why: 'Trading the wool for salt right away leaves only 4 spaces for the Salter\'s lot of 5. Buy and sell salt while holding the wool, and you can serve both buyers for 13 fish instead of getting 12 from the Cook twice.'
    },
    {
      id: 'lesson-13', title: 'Bread and Salt', group: 'Mixed orders',
      home: 'fish', start: { fish: 4 }, best: 7, trap: 5,
      note: 'Can you bring the Cook everything needed for one meal?',
      stalls: [
        stall('Baker', fish(2), bread(3), 1),
        stall('Salter', fish(1), salt(2), 1),
        stall('Grocer', bread(3), fish(3), 1),
        stall('Cook', [bread(3), salt(2)], fish(6), 1)
      ],
      line: ['baker', 'salter', 'cook'],
      why: 'Selling bread alone to the Grocer leaves you with 5 fish. Spending one more fish on salt completes the Cook’s order and brings you to 7.'
    },
    {
      id: 'lesson-14', title: 'Two Hungry Crews', group: 'Mixed orders',
      home: 'fish', start: { fish: 6 }, best: 14, trap: 11,
      note: 'How much bread can you spare while keeping both orders within reach?',
      stalls: [
        stall('Baker', fish(2), bread(3), 2),
        stall('Salter', fish(2), salt(3), 1),
        stall('Grocer', bread(2), fish(3), 2),
        stall('Cook', [bread(3), salt(1)], fish(6), 1),
        stall('Sailor', [bread(1), salt(2)], fish(5), 1)
      ],
      line: ['baker', 'baker', 'salter', 'cook', 'sailor', 'grocer'],
      why: 'Selling twice to the Grocer leaves too little bread for the Cook. Set aside 4 bread and 3 salt for the Cook and Sailor. Sell the last 2 bread to the Grocer to finish with 14 fish.'
    },
    {
      id: 'lesson-15', title: 'One Last Pinch', group: 'Mixed orders',
      home: 'fish', start: { fish: 4 }, best: 11, trap: 9,
      note: 'Who should get the only salt in the market?',
      stalls: [
        stall('Baker', fish(2), bread(4), 1),
        stall('Salter', fish(1), salt(1), 1),
        stall('Weaver', bread(2), wool(2), 1),
        stall('Cook', [bread(4), salt(1)], fish(8), 1),
        stall('Dyer', [wool(2), salt(1)], fish(7), 1),
        stall('Grocer', bread(2), fish(3), 2)
      ],
      line: ['baker', 'salter', 'weaver', 'dyer', 'grocer'],
      why: 'The Cook pays 8 fish but takes all your bread, so you finish with 9. The Dyer pays one fish less, yet leaves 2 bread to sell for 3 fish, bringing you to 11.'
    },
    {
      id: 'lesson-16', title: 'Room for Supper', group: 'Mixed orders',
      home: 'fish', start: { fish: 6 }, cap: 5, best: 15, trap: 14,
      note: 'Your basket holds 5 goods besides fish. Can you fit both orders into your trading plan?',
      stalls: [
        stall('Baker', fish(2), bread(4), 1),
        stall('Salter', fish(1), salt(3), 1),
        stall('Hawker', fish(2), salt(1), 1),
        stall('Cook', [bread(2), salt(1)], fish(6), 1),
        stall('Sailor', [bread(2), salt(2)], fish(7), 1),
        stall('Grocer', bread(2), fish(3), 1),
        stall('Pickler', salt(1), fish(1), 1)
      ],
      line: ['baker', 'hawker', 'cook', 'salter', 'sailor', 'pickler'],
      why: 'Selling 2 bread to make room for the Salter leaves you with at most 14 fish. The Hawker’s single salt fits beside 4 bread, letting you fill the Cook’s order first and finish with 15 fish.'
    }
  ];
});
