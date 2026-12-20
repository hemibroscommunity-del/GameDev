/* v2.3.6356: the market exchange's words (src/ui/panels/buildings/ExchangePanel.jsx; docs/specs/player-words.md, wave W1) */
export const SAY = Object.freeze({
  /* the head: the title, the way to the auction house, the wallet's line */
  'exchange.title': 'Marketplace',
  'exchange.auctionHouse': 'Auction House',
  'exchange.auctionHint': 'Buy now or bid ›',
  'exchange.walletHint': 'Trade by gear type \xB7 Orders last 24h \xB7 Refunds by mail',
  /* the tabs */
  'exchange.tabBuy': 'Buy',
  'exchange.tabSell': 'Sell',
  'exchange.tabOrders': 'My Orders',
  'exchange.refresh': 'Refresh orders',
  /* the kind of gear, and the filters */
  'exchange.category': 'Category',
  'exchange.type': 'Type',
  'exchange.filters': 'Filters:',
  'exchange.anyElement': 'Any element',
  'exchange.elementAnd': ' + {element}',
  'exchange.materialTier': 'Material Tier',
  'exchange.elementOptional': 'Element (optional)',
  'exchange.any': 'Any',
  'exchange.done': 'Done',
  /* the price */
  'exchange.maxPay': "Max you'll pay",
  'exchange.askPrice': 'Ask Price',
  'exchange.goldAlt': 'gold',
  'exchange.estimate': 'Est. value: ~{gold}G',
  /* selling from the stash */
  'exchange.selectItem': 'Select Item from Stash',
  'exchange.clearShard': 'Remove the shard at the Gem Works first',
  'exchange.stashEmpty': 'No items in stash to sell',
  /* the place button, and its answers */
  'exchange.placeBuy': 'Place Buy Order ({price}G)',
  'exchange.placeSell': 'List for Sale ({price}G)',
  'exchange.notEnoughGold': 'Not enough gold!',
  'exchange.selectFirst': 'Select an item first!',
  'exchange.failed': 'Failed!',
  'exchange.boughtFor': 'Bought for {price}G!',
  'exchange.soldFor': 'Sold for {price}G!',
  'exchange.buyPlaced': 'Buy order placed!',
  'exchange.listed': 'Listed for sale!',
  'exchange.serverError': 'Server error!',
  /* the order book */
  'exchange.orderBook': 'Order Book — {tier} {type}',
  'exchange.sellOrders': 'SELL ORDERS (lowest first)',
  'exchange.buyOrders': 'BUY ORDERS (highest first)',
  'exchange.you': '(you)',
  'exchange.noOrders': 'No orders yet. Be the first!',
  /* my orders */
  'exchange.activeOrders': 'Your Active Orders ({count})',
  'exchange.noActive': 'No active orders',
  'exchange.badgeBuy': 'BUY',
  'exchange.badgeSell': 'SELL',
  'exchange.minutesLeft': '{min}m left',
  'exchange.cancelled': 'Order cancelled',
  'exchange.cancelFailed': 'Cancel failed',
});
