import { useTownEditor } from '@/ui/kit/WindowShell.jsx';
import { coinArtFor, COIN_ONE } from '@/game/coinArt.js';   /* v2.3.3734: the owner's coin piles */
import React from 'react';
import { BLACKSMITH_TIERS, ELEMENTS, MKT_CATEGORIES, MKT_TIERS, MKT_WOOD_TIERS, WEAPON_TYPES, WOODWORKING_TIERS, estimateMktPrice } from '@/data/index.js';
import { storeEnabled } from '@/ui/storeApi.js';   /* v2.3.2476 */
import { _asyncToGenerator, _objectSpread, _regenerator, _slicedToArray } from '@/lib/babelHelpers.js';

import { pushDmgPopup } from '@/game/combatHelpers.js';
import { claimPlace, releasePlace } from '@/game/storeSellTap.js';   /* v2.3.4369: one Place tap at a time */
import { cue } from '@/game/eventSounds.js';   /* v2.3.3434: the market's moments heard, as the auction house's are */
import { act } from '@/game/actions.js';   /* v2.3.5191: the page's requests leave through the action door (card K PR 7) */
import { SAY } from '@/data/say/exchange.js';   /* v2.3.6356: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
// v2.3.7342. Sell still uses the same stash index. Put the shelf with
// the other choices so it cannot push the price or submit button away.
function marketShelf({
  rpgState, mktSellItem, setMktSellItem, setMktCategory, setMktSubtype,
  setMktTier, setMktElement1, setMktElement2,
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: 'bt-market-stock',
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98',
      marginBottom: 4
    }
  }, say(SAY, 'exchange.selectItem')), /*#__PURE__*/React.createElement("div", {
    className: 'bt-market-stock',
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 3,
      marginBottom: 6
    }
  }, (rpgState.weaponStash || []).map(function (sw, i) {
    var _WEAPON_TYPES$sw$type;
    if (sw && sw.unrevealed) return null; /* v2.3.4012: a "?" is revealed before it is sold (game/revealBag.js) */
    /* v2.3.7433: the Exchange promises a recoverable gem. A shard
       weapon can still go to auction, but cannot fill that order. */
    var blocked = !!sw.shardLand;
    var sel = !blocked && mktSellItem === i;
    return /*#__PURE__*/React.createElement("button", {
      key: i, 'data-market-stock': i, 'aria-pressed': sel, disabled: blocked,
      onClick: function onClick() {
        setMktSellItem(i);
        setMktCategory('weapon');
        setMktSubtype(sw.type);
        if (sw.gearBase) setMktTier(sw.gearBase);
        setMktElement1(sw.element1 || null);
        setMktElement2(sw.element2 || null);
      },
      /* v2.3.1235: batch-3 rollout — stash chips adopt the corrected
         chip recipe (brass-soft fill + brass edge when selected, line
         border + secondary text idle) and the 44px hitbox floor. */
      style: {
        minHeight: 44,
        padding: '4px 10px',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        border: '1px solid ' + (sel ? '#D8AA58' : 'rgba(229,237,233,.20)'),
        background: sel ? 'rgba(216,170,88,.15)' : 'transparent',
        color: sel ? '#D8AA58' : '#B6C1BE',
        cursor: blocked ? 'default' : 'pointer',
        fontFamily: 'inherit'
      }
    }, ((_WEAPON_TYPES$sw$type = WEAPON_TYPES[sw.type]) === null || _WEAPON_TYPES$sw$type === void 0 ? void 0 : _WEAPON_TYPES$sw$type.emoji) || '⚔️', " ", sw.name,
      blocked && React.createElement("span", { style: { display: 'block', color: '#F0C878' } }, say(SAY, 'exchange.clearShard')));
  }), (!rpgState.weaponStash || rpgState.weaponStash.length === 0) && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: '#8D9B98',
      fontStyle: 'italic'
    }
  }, say(SAY, 'exchange.stashEmpty'))));
}

/* === ExchangePanel — buildingPanel === 'exchange' sub-panel === */
/* v2.3.876: extracted verbatim from the buildingPanel === 'exchange'
   clause in BroTown.jsx (the player marketplace: buy/sell orders,
   price estimation, order matching). Behavior-frozen UI decomposition;
   the gate stays in BroTown. 21 props (rpgState, stateRef, setRpgState
   plus the 9 mkt* state values and their 9 setters). Data imports
   verified real exports; BT_API_BASE re-imported from @/networking
   (byte-identical to BroTown's local var); async/regenerator + spread/
   slice babel helpers imported; hoisted optional-chaining temps declared
   locally. encodeURIComponent and fetch are browser globals. */
// The order panel also renders without a document. In that case the price
// field has no visual viewport or keyboard, and keeps its native controls.
const usePriceEditor = typeof document === 'undefined'
  ? () => ({ bind: () => ({}), done: () => null })
  : useTownEditor;

export function ExchangePanel(props) {
  /* v2.3.7342. Keep the quoted price with the original Place button
     while browsing a long list. No change to the order or its guard. */
  const editor = usePriceEditor();
  const priceField = editor.bind('price');
  var rpgState = props.rpgState,
    stateRef = props.stateRef,
    setRpgState = props.setRpgState,
    mktCategory = props.mktCategory,
    mktElement1 = props.mktElement1,
    mktElement2 = props.mktElement2,
    mktMode = props.mktMode,
    mktOrders = props.mktOrders,
    mktPrice = props.mktPrice,
    mktSellItem = props.mktSellItem,
    mktSubtype = props.mktSubtype,
    mktTier = props.mktTier,
    setMktCategory = props.setMktCategory,
    setMktElement1 = props.setMktElement1,
    setMktElement2 = props.setMktElement2,
    setMktMode = props.setMktMode,
    setMktOrders = props.setMktOrders,
    setMktPrice = props.setMktPrice,
    setMktSellItem = props.setMktSellItem,
    setMktSubtype = props.setMktSubtype,
    setMktTier = props.setMktTier,
    setBuildingPanel = props.setBuildingPanel;   /* v2.3.2476: the door to the auction house */
  var _BLACKSMITH_TIERS$mkt, _BLACKSMITH_TIERS$mkt2, _MKT_CATEGORIES$mktCa, _R$weaponStash, _WEAPON_TYPES$mktSubt, _WEAPON_TYPES$o, _WEAPON_TYPES$st, _WEAPON_TYPES$st2, _WEAPON_TYPES$sw, _WOODWORKING_TIERS$mk, _WOODWORKING_TIERS$mk2, _data$cancelled, _data$cancelled2, _data$matchedOrder;
  /* v2.3.1118: market ops are settled by the GameRoom DO now, so every
     call carries the session's room -- a ?room=qa1 tester's escrow must
     land in the DO that holds their wallet, not brotown-1's. */
  var _mktRoom = function _mktRoom() {
    try {
      return encodeURIComponent(stateRef.current._currentRoom || 'brotown-1');
    } catch (e) {
      return 'brotown-1';
    }
  };
  /* v2.3.1235: owner design correction §7 (Marketplace) — the Material
     Tier + Element chip walls are collapsed behind one "Filters" summary
     row.  Open/closed is pure LOCAL UI state (the filter VALUES stay in
     the lifted mkt* props from BroTown, untouched). */
  var _React$useState = React.useState(false),
    _React$useState2 = _slicedToArray(_React$useState, 2),
    mktFiltersOpen = _React$useState2[0],
    setMktFiltersOpen = _React$useState2[1];
  /* v2.3.4369: the sweep's V8a P1-7 (an old pick).  The weapon to sell is
     remembered by its PLACE in the stash (BroTown's mktSellItem), and that
     state outlives the window: closed and reopened, the old chip was still
     lit over a bag that had changed under it, and "List for Sale" listed the
     weapon now at that place under the old one's name.  So opening the
     window starts with nothing picked.  (Interim, review R2: until the worker
     names a sold weapon by its id; game/storeSellTap.js.) */
  React.useEffect(function () {
    setMktSellItem(null);
  }, []);
  /* v2.3.1235: summary strings for the collapsed Filters row, built from
     the live mktTier / mktElement1 / mktElement2 props (same tier-label
     fallback chain the order-book heading uses). */
  var _mktTierBS = BLACKSMITH_TIERS[mktTier];
  var _mktTierWW = WOODWORKING_TIERS[mktTier === null || mktTier === void 0 ? void 0 : mktTier.replace('ww_', '')];
  var mktTierSummary = (_mktTierBS === null || _mktTierBS === void 0 ? void 0 : _mktTierBS.label) || (_mktTierWW === null || _mktTierWW === void 0 ? void 0 : _mktTierWW.label) || mktTier;
  var mktElemSummary = mktElement1 === null ? say(SAY, 'exchange.anyElement') : mktElement1 + (mktElement2 ? say(SAY, 'exchange.elementAnd', { element: mktElement2 }) : '');
  /* v2.3.1232: Lantern Slate restyle (docs/LANTERN-SLATE-SPEC.md) \u2014
     panel surface + icon header, segmented buy/sell/orders tabs on a
     #121B20 track with the brass bottom edge, 32px/999 filter chips
     (brass-fill when selected), gold-icon prices, and ONE brass primary
     (the place-order button).  Styles + JSX grouping only \u2014 every
     handler, fetch, and settled/legacy branch is byte-identical. */
  /* v2.3.1235: batch-3 rollout — correction-pass compliance
     (docs/LANTERN-SLATE-SPEC.md + game.css :root). Presentation only,
     every handler/fetch byte-identical. Remaining v2.3.1232 tokens
     remapped onto the approved set (sheet #1E2E34, well #111E23,
     raised #293B41, card #24363C, text #F4F0E7/#B6C1BE/#8D9B98/#667875,
     lines rgba(229,237,233,.11/.20), brass #D8AA58); order-book and
     my-order rows move off per-row cards into one recessed well with
     hairline dividers (contract: dividers over row cards); cancel
     becomes a danger OUTLINE (filled red is never used); refresh 🔄
     emoji chrome becomes a text glyph; refresh/cancel hit the 44px
     hitbox floor. The Checkpoint-B §6 fixes (filters summary row +
     sheet, 16px scroll tail, 12px copy) are preserved untouched. */
  var LS_WELL235 = {
    background: '#111E23',
    borderRadius: 10,
    padding: 4,
    boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.025)',
    marginBottom: 4
  };
  var LS_DIV235 = '1px solid rgba(229,237,233,.11)';
  const stock = mktMode === 'sell' && marketShelf(props);
  return React.createElement("div", {
    'data-town': editor.mode, 'data-market': mktMode,
    style: {
      ...editor.style, margin: -20,
      /* v2.3.1235: Checkpoint B — +16px bottom breathing room so the last
         order-book row never ends flush against the modal edge. */
      padding: '16px 14px 32px',
      background: '#1E2E34' /* v2.3.1235: batch-3 rollout — sheet token */,
      borderRadius: 14,
      textAlign: 'left',
      fontFamily: "'Source Sans 3',sans-serif"
    }
  }, React.createElement("div", { className: 'bt-market-picks' },
  /*#__PURE__*/React.createElement("div", { className: 'bt-market-title',
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
      paddingRight: 24
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: "/icons/ui/panel-shop.webp",   /* v2.3.3688: the market stall, the store's picture everywhere (was the scales: the owner, "When I see scales I think of law instead of a store") */
    alt: "",
    draggable: false,
    style: {
      width: 26,
      height: 26,
      objectFit: 'contain'
    },
    onError: function onError(e) {
      e.currentTarget.replaceWith(document.createTextNode('\uD83C\uDFEA'));
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '.10em',
      color: '#F4F0E7'
    }
  }, say(SAY, 'exchange.title'))),
  /* ═══ v2.3.2476: THE OTHER SHELF ═══
     This screen matches KINDS of weapon in a bucket; the auction house sells
     THIS one at the seller's own price, with bids. Two different things, both
     live, so each says where the other is. Gated on the store cap, and on the
     setter actually being passed, so it cannot appear as a button that does
     nothing. */
  (storeEnabled() && setBuildingPanel) ? /*#__PURE__*/React.createElement("button", {
    type: 'button', 'data-market-auction': '',
    onClick: function onClick() { setBuildingPanel('store'); },
    /* v2.3.3481: the 2026-10-19 UI review -- a way to another window wore
       brass, which Lantern Slate keeps for selection and the one main action
       (here the selected chips and Place Buy Order): now the secondary
       recipe, raised + strong hairline + primary text, as the panel's own
       Done button; and 44 px, the one control here under the touch guide
       (it was 40). */
    style: {
      width: '100%', minHeight: 44, margin: '6px 0 8px', padding: '0 12px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
      borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
      border: '1px solid rgba(229,237,233,.20)', background: '#293B41', color: '#F4F0E7',
      fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em',
      WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation'
    }
  }, /*#__PURE__*/React.createElement("span", null, say(SAY, 'exchange.auctionHouse')),
     /*#__PURE__*/React.createElement("span", {
       style: { fontSize: 11, fontWeight: 600, textTransform: 'none', letterSpacing: 0, color: '#B6C1BE' }
     }, say(SAY, 'exchange.auctionHint'))) : null,
  /*#__PURE__*/React.createElement("div", { className: 'bt-market-wallet',
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 5,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: coinArtFor(rpgState.coins), /* v2.3.3734: the pile for the amount */
    alt: "",
    draggable: false,
    style: {
      width: 16,
      height: 16,
      objectFit: 'contain'
    },
    onError: function onError(e) {
      e.currentTarget.replaceWith(document.createTextNode('\uD83D\uDCB0'));
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16 /* v2.3.1235: batch-3 rollout — wallet is a key number (16-18/700 tabular) */,
      fontWeight: 700,
      fontVariantNumeric: 'tabular-nums',
      color: '#D8AA58'
    }
  }, rpgState.coins), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12, /* v2.3.1235: Checkpoint B — hint copy floor 12px */
      color: '#8D9B98'
    }
  },
  /* v2.3.3481: the 2026-10-19 UI review -- "Buy & sell · Listings" did not
     say this is an order book: orders rest per KIND of gear (tier, type,
     elements), buy and sell alike last 24h (market.js ORDER_EXPIRY), and an
     expired or cancelled one is refunded through the mail (_creditPlayer). */
  say(SAY, 'exchange.walletHint'))), /*#__PURE__*/React.createElement("div", { className: 'bt-market-tabs',
    style: {
      display: 'flex',
      gap: 2,
      marginBottom: 10,
      padding: 2,
      borderRadius: 8,
      /* v2.3.1235: batch-3 rollout — well token + shared .ui-well recipe */
      background: '#111E23',
      boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.025)'
    }
  },[['buy', say(SAY, 'exchange.tabBuy')], ['sell', say(SAY, 'exchange.tabSell')], ['orders', say(SAY, 'exchange.tabOrders')]].map(function (_ref119) {
    var _ref120 = _slicedToArray(_ref119, 2),
      id = _ref120[0],
      label = _ref120[1];
    /* v2.3.1232: segmented tab — active #2B3940 + 2px brass bottom edge */
    return /*#__PURE__*/React.createElement("button", {
      key: id, 'data-market-tab': id, 'aria-pressed': mktMode === id,
      onClick: function onClick() {
        return setMktMode(id);
      },
      style: {
        flex: 1,
        minHeight: 44 /* v2.3.1235: batch-3 rollout — 44px hitbox floor on tab segments */,
        padding: '0 2px',
        fontSize: 12,
        fontWeight: 700,
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        /* v2.3.1235: batch-3 rollout — raised/brass/text tokens */
        background: mktMode === id ? '#293B41' : 'transparent',
        boxShadow: mktMode === id ? 'inset 0 -2px 0 #D8AA58' : 'none',
        color: mktMode === id ? '#F4F0E7' : '#8D9B98',
        fontFamily: 'inherit'
      }
    }, label);
  })), mktMode !== 'orders' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98',
      marginBottom: 4
    }
  }, say(SAY, 'exchange.category')), /*#__PURE__*/React.createElement("div", {
    className: 'bt-market-options',
    style: {
      display: 'flex',
      gap: 4,
      marginBottom: 8
    }
  }, Object.entries(MKT_CATEGORIES).map(function (_ref121) {
    var _ref122 = _slicedToArray(_ref121, 2),
      k = _ref122[0],
      c = _ref122[1];
    return /*#__PURE__*/React.createElement("button", {
      key: k,
      onClick: function onClick() {
        setMktCategory(k);
        setMktSubtype(c.subtypes[0]);
      },
      /* v2.3.1235: filter chip restyle (design correction §7) — 44px
         touch target, active = brass-soft fill + brass text + brass
         hairline, inactive = line border + secondary text; emoji icon
         dropped from the label (text only). */
      style: {
        flex: 1,
        minHeight: 44,
        padding: '0 8px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        border: '1px solid ' + (mktCategory === k ? '#D8AA58' : 'rgba(229,237,233,0.20)'),
        background: mktCategory === k ? 'rgba(216,170,88,0.15)' : 'transparent',
        color: mktCategory === k ? '#D8AA58' : '#B6C1BE',
        cursor: 'pointer',
        fontFamily: 'inherit'
      }
    }, c.label);
  })), ((_MKT_CATEGORIES$mktCa = MKT_CATEGORIES[mktCategory]) === null || _MKT_CATEGORIES$mktCa === void 0 ? void 0 : _MKT_CATEGORIES$mktCa.subtypes.length) > 1 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98',
      marginBottom: 4
    }
  }, say(SAY, 'exchange.type')), /*#__PURE__*/React.createElement("div", {
    className: 'bt-market-options',
    style: {
      display: 'flex',
      gap: 4,
      marginBottom: 8
    }
  }, MKT_CATEGORIES[mktCategory].subtypes.map(function (st) {
    var _WEAPON_TYPES$st2;
    return /*#__PURE__*/React.createElement("button", {
      key: st,
      onClick: function onClick() {
        return setMktSubtype(st);
      },
      /* v2.3.1235: filter chip restyle (see category chips); weapon
         emoji dropped from the label (design correction §7). */
      style: {
        flex: 1,
        minHeight: 44,
        padding: '0 8px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        border: '1px solid ' + (mktSubtype === st ? '#D8AA58' : 'rgba(229,237,233,0.20)'),
        background: mktSubtype === st ? 'rgba(216,170,88,0.15)' : 'transparent',
        color: mktSubtype === st ? '#D8AA58' : '#B6C1BE',
        cursor: 'pointer',
        fontFamily: 'inherit'
      }
    }, ((_WEAPON_TYPES$st2 = WEAPON_TYPES[st]) === null || _WEAPON_TYPES$st2 === void 0 ? void 0 : _WEAPON_TYPES$st2.label) || st);
  }))), /* v2.3.1235: Filters disclosure row (design correction §7) — the
     Material Tier + Element chip walls collapse behind this single
     44px raised row so Max Bid + the primary stay above the fold.
     Summary is built from the live mktTier/mktElement1/mktElement2
     selections; text chevron, no emoji. */
  /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      return setMktFiltersOpen(!mktFiltersOpen);
    },
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      minHeight: 44,
      padding: '0 12px',
      marginBottom: 8,
      borderRadius: 10,
      border: '1px solid rgba(229,237,233,0.20)',
      background: '#293B41',
      color: '#F4F0E7',
      fontSize: 12,
      fontWeight: 600,
      cursor: 'pointer',
      textAlign: 'left',
      fontFamily: 'inherit'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '.12em',
      color: '#B6C1BE'
    }
  }, say(SAY, 'exchange.filters')), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, mktTierSummary, " \xB7 ", mktElemSummary), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 700,
      color: '#D8AA58',
      transform: mktFiltersOpen ? 'rotate(90deg)' : 'none',
      transition: 'transform .15s ease'
    }
  }, "›")), mktFiltersOpen && /*#__PURE__*/React.createElement("div", {
    /* v2.3.1235: inline secondary filter sheet — sheet surface holding
       the MOVED tier/element chip groups (tap handlers byte-identical
       to the pre-collapse chips) plus a Done secondary. */
    style: {
      padding: '10px 10px 12px',
      marginBottom: 8,
      borderRadius: 10,
      border: '1px solid rgba(229,237,233,0.11)',
      background: '#1E2E34'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98',
      marginBottom: 4
    }
  }, say(SAY, 'exchange.materialTier')), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 4,
      marginBottom: 8,
      maxHeight: 152,
      overflowY: 'auto'
    }
  }, (mktCategory === 'weapon' && (mktSubtype === 'bow' || mktSubtype === 'staff') ? MKT_WOOD_TIERS : MKT_TIERS).map(function (t) {
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: function onClick() {
        setMktTier(t.id);
        setMktPrice(estimateMktPrice(t.id, mktSubtype));
      },
      /* v2.3.1235: filter chip restyle (see category chips) */
      style: {
        minHeight: 44,
        padding: '0 12px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        border: '1px solid ' + (mktTier === t.id ? '#D8AA58' : 'rgba(229,237,233,0.20)'),
        background: mktTier === t.id ? 'rgba(216,170,88,0.15)' : 'transparent',
        color: mktTier === t.id ? '#D8AA58' : '#B6C1BE',
        cursor: 'pointer',
        fontFamily: 'inherit'
      }
    }, t.label);
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98',
      marginBottom: 4
    }
  }, say(SAY, 'exchange.elementOptional')), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 4,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      setMktElement1(null);
      setMktElement2(null);
    },
    /* v2.3.1235: filter chip restyle (see category chips) */
    style: {
      minHeight: 44,
      padding: '0 12px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      border: '1px solid ' + (mktElement1 === null ? '#D8AA58' : 'rgba(229,237,233,0.20)'),
      background: mktElement1 === null ? 'rgba(216,170,88,0.15)' : 'transparent',
      color: mktElement1 === null ? '#D8AA58' : '#B6C1BE',
      cursor: 'pointer',
      fontFamily: 'inherit'
    }
  }, say(SAY, 'exchange.any')), Object.entries(ELEMENTS).filter(function (_ref123) {
    var _ref124 = _slicedToArray(_ref123, 2),
      k = _ref124[0],
      e = _ref124[1];
    return e.type !== 'endgame';
  }).map(function (_ref125) {
    var _ref126 = _slicedToArray(_ref125, 2),
      k = _ref126[0],
      e = _ref126[1];
    return /*#__PURE__*/React.createElement("button", {
      key: k,
      onClick: function onClick() {
        return setMktElement1(mktElement1 === k ? null : k);
      },
      /* v2.3.1235: filter chip restyle (see category chips) */
      style: {
        minHeight: 44,
        padding: '0 12px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        border: '1px solid ' + (mktElement1 === k ? '#D8AA58' : 'rgba(229,237,233,0.20)'),
        background: mktElement1 === k ? 'rgba(216,170,88,0.15)' : 'transparent',
        color: mktElement1 === k ? '#D8AA58' : '#B6C1BE',
        cursor: 'pointer',
        fontFamily: 'inherit'
      }
    }, k);
  })), /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      return setMktFiltersOpen(false);
    },
    /* v2.3.1235: Done — secondary button closes the inline filter sheet */
    style: {
      width: '100%',
      minHeight: 44,
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 700,
      border: '1px solid rgba(229,237,233,0.20)',
      background: '#293B41',
      color: '#F4F0E7',
      cursor: 'pointer',
      fontFamily: 'inherit'
    }
  }, say(SAY, 'exchange.done'))), editor.mode && stock)),
  mktMode !== 'orders' && React.createElement(React.Fragment, null,
  /*#__PURE__*/React.createElement("div", { className: 'bt-market-price',
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
      textTransform: 'uppercase',
      letterSpacing: '.14em',
      color: '#8D9B98'
    }
  },
  /* v2.3.3481: the 2026-10-19 UI review -- "Max Bid 100" beside "Est: ~25G"
     read as a bid four times the value. It is the most you pay: an order
     that fills at once pays the resting seller's lower price and gets the
     rest back (market.js, the 'price improvement' refund), and one that
     rests pays it when a seller comes -- so the label says so; "Est." is the
     game's own formula of the kind's value (estimateMktPrice), not market
     history, so it says "value". */
  say(SAY, mktMode === 'buy' ? 'exchange.maxPay' : 'exchange.askPrice')), /*#__PURE__*/React.createElement("input", {
    ...priceField, 'data-market-input': '', inputMode: editor.mode ? 'numeric' : undefined,
    'aria-label': say(SAY, mktMode === 'buy' ? 'exchange.maxPay' : 'exchange.askPrice'),
    type: "number",
    min: 1,
    max: 99999,
    value: mktPrice,
    onChange: function onChange(e) {
      return setMktPrice(Math.max(1, +e.target.value || 1));
    },
    /* v2.3.1235: batch-3 rollout — input trough on the approved well
       token with the strong hairline, 44px input height, brass value,
       brass-highlight caret (shared LS_INPUT recipe). */
    style: {
      width: 84,
      height: 44,
      padding: '0 10px',
      borderRadius: 8,
      border: '1px solid rgba(229,237,233,.20)',
      background: '#111E23',
      color: '#D8AA58',
      fontSize: 16 /* v2.3.1233b: iOS zoom guard */,
      fontWeight: 700,
      fontVariantNumeric: 'tabular-nums',
      fontFamily: 'Source Sans 3,sans-serif',
      textAlign: 'right',
      outline: 'none',
      caretColor: '#EAC675'
    }
  }), /*#__PURE__*/React.createElement("img", {
    src: COIN_ONE, /* v2.3.3734: the one coin, a unit beside a price */
    alt: say(SAY, 'exchange.goldAlt'),
    draggable: false,
    style: {
      width: 16,
      height: 16,
      objectFit: 'contain'
    },
    onError: function onError(e) {
      e.currentTarget.replaceWith(document.createTextNode('🪙'));
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12, /* v2.3.1235: Checkpoint B — meta copy floor 12px */
      color: '#8D9B98',
      fontVariantNumeric: 'tabular-nums',
      marginLeft: 'auto'
    }
  }, say(SAY, 'exchange.estimate', { gold: estimateMktPrice(mktTier, mktSubtype) }))), !editor.mode && stock, /*#__PURE__*/React.createElement("button", {
    'data-market-place': mktMode, onMouseDown: editor.keepFocus,
    /* v2.3.4369: the sweep's V8a P1-7.  ONE tap at a time (claimPlace: a
       second tap while the first is unanswered does nothing, as the item
       card's sellInFlight has done since v2.3.2507), and a sell's pick is
       cleared on EVERY answer -- a refusal and a "Server error!" kept it lit
       before, so the next tap listed whatever weapon had slid into that place
       under the old one's name.  Interim patches until the worker names a
       sold weapon by its id (review R2); no timeout here on purpose
       (game/storeSellTap.js says why).  The handler below is unchanged. */
    onClick: (function (placeTap) {
      return function onClick() {
        var S = stateRef.current;
        if (!claimPlace(S)) return;
        var wasSell = mktMode === 'sell';
        placeTap().then(function () {}, function () {}).then(function () {
          releasePlace(S);
          if (wasSell) setMktSellItem(null);
        });
      };
    })(/*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
      var S, R, _R$weaponStash, sellItem, _BLACKSMITH_TIERS$mkt, _WOODWORKING_TIERS$mk, tierLabel, res, data, execPrice, _data$matchedOrder, refund, ob, obd, _t9, _t0;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.p = _context0.n) {
          case 0:
            S = stateRef.current, R = S.rpg;
            if (R) {
              _context0.n = 1;
              break;
            }
            return _context0.a(2);
          case 1:
            if (!(mktMode === 'buy')) {
              _context0.n = 3;
              break;
            }
            if (!(R.coins < mktPrice)) {
              _context0.n = 2;
              break;
            }
            pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.notEnoughGold'), '#D95C54'); cue('denied');   /* v2.3.3462: heard */
            return _context0.a(2);
          case 2:
            _context0.n = 4;
            break;
          case 3:
            if (!(mktMode === 'sell')) {
              _context0.n = 4;
              break;
            }
            if (!(mktSellItem === null || !((_R$weaponStash = R.weaponStash) !== null && _R$weaponStash !== void 0 && _R$weaponStash[mktSellItem]))) {
              _context0.n = 4;
              break;
            }
            pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.selectFirst'), '#D95C54');
            return _context0.a(2);
          case 4:
            sellItem = mktMode === 'sell' ? R.weaponStash[mktSellItem] : null;
            if (sellItem && sellItem.shardLand) {
              pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.clearShard'), '#D95C54');
              return _context0.a(2);
            }
            /* Call server API */
            _context0.p = 5;
            tierLabel = ((_BLACKSMITH_TIERS$mkt = BLACKSMITH_TIERS[mktTier]) === null || _BLACKSMITH_TIERS$mkt === void 0 ? void 0 : _BLACKSMITH_TIERS$mkt.label) || ((_WOODWORKING_TIERS$mk = WOODWORKING_TIERS[mktTier === null || mktTier === void 0 ? void 0 : mktTier.replace('ww_', '')]) === null || _WOODWORKING_TIERS$mk === void 0 ? void 0 : _WOODWORKING_TIERS$mk.label) || mktTier;
            _context0.n = 6;
            return act('http:/api/market/place', {   /* v2.3.5191: through the action door (actions.js) */
                type: mktMode,
                category: mktCategory,
                subtype: mktSubtype,
                tierKey: mktTier,
                element1: mktElement1,
                element2: mktElement2,
                price: mktPrice,
                item: sellItem,
                /* v2.3.1118: settling workers escrow the weapon out of
                   the SERVER's stash copy by this index and ignore the
                   `item` blob above (kept for legacy workers). */
                stashIndex: mktSellItem,
                tierLabel: tierLabel,
                playerName: S.myName,
                playerId: S.myId
              }, { query: 'room=' + _mktRoom() });
          case 6:
            res = _context0.v;
            _context0.n = 7;
            return res.json();
          case 7:
            data = _context0.v;
            if (data.ok) {
              _context0.n = 8;
              break;
            }
            pushDmgPopup(S, S.player.x, S.player.y - 30, data.code === 'exchange.clearShard' ? say(SAY, 'exchange.clearShard') : data.error || say(SAY, 'exchange.failed'), '#D95C54');
            return _context0.a(2);
          case 8:
            /* ═══ v2.3.2476: THE LEGACY SELF-CREDIT PATH IS GONE ═══
               Until now this branch ran whenever a response arrived WITHOUT
               `settled: true`: it spliced the weapon out of the stash and
               moved the coins itself. That was the deploy-order fallback for
               a worker that predated server-side settlement (v2.3.1118), and
               handoff rule zero says exactly what such a fallback is for --
               "to be deleted once every worker in production advertises the
               capability, not to be extended". Every worker has settled the
               order book for hundreds of versions; what was left was a client
               that still knew how to pay itself, one missing flag away from
               free duplication.

               So: no local mutation on either path. Escrow was taken from the
               server's own copies at placement and every payout and refund
               arrives on the authoritative player_state echo (or in the mail
               when the other side is offline). If a response somehow lacks
               the flag now, the honest outcome is that nothing changes on
               screen until the echo says otherwise -- which is what the rest
               of the economy already does. */
            /* _compStats gold tallies stay client-tracked on both paths
               (cosmetic lifetime counters, not wallet state). */
            if (data.matched) {
              if (R._compStats) {
                if (mktMode === 'buy') R._compStats.totalGoldSpent += data.execPrice;
                else R._compStats.totalGoldEarned += data.execPrice;
              }
            } else if (R._compStats && mktMode === 'buy') {
              R._compStats.totalGoldSpent += mktPrice;
            }
            if (mktMode === 'sell' && mktSellItem !== null) setMktSellItem(null);
            if (data.matched) {
              execPrice = data.execPrice;
              pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, mktMode === 'buy' ? 'exchange.boughtFor' : 'exchange.soldFor', { price: execPrice }), '#59BF91');
              /* v2.3.3434: the auction house's own sounds (collect() and the
                 beep() below were silent since v2.3.1103) */
              cue(mktMode === 'buy' ? 'marketBuy' : 'marketSold');
            } else {
              pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, mktMode === 'buy' ? 'exchange.buyPlaced' : 'exchange.listed'), '#D8A85F');
              cue('marketList');
            }
            /* Refresh order book from server */
            _context0.p = 9;
            _context0.n = 10;
            return act('http:/api/market/orders', {}, { query: 'category=' + mktCategory + '&subtype=' + mktSubtype + '&tier=' + mktTier + '&room=' + _mktRoom() });   /* v2.3.5191: through the action door (actions.js) */
          case 10:
            ob = _context0.v;
            _context0.n = 11;
            return ob.json();
          case 11:
            obd = _context0.v;
            if (obd.ok) setMktOrders(obd.orders);
            _context0.n = 13;
            break;
          case 12:
            _context0.p = 12;
            _t9 = _context0.v;
          case 13:
            _context0.n = 15;
            break;
          case 14:
            _context0.p = 14;
            _t0 = _context0.v;
            pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.serverError'), '#D95C54');
          case 15:
            return _context0.a(2);
        }
      }, _callee0, null, [[9, 12], [5, 14]]);
    }))),
    /* v2.3.1235: THE filled-gold primary of the surface — gradient
       brass on #172126 ink, #EAC675 edge, radius 10 (exact committed
       tokens, design correction §7); label emoji dropped. */
    style: {
      width: '100%',
      minHeight: 44,
      padding: '0 12px',
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 700,
      border: '1px solid #EAC675',
      background: 'linear-gradient(180deg,#E2B765,#D2A14D)',
      color: '#172126',
      cursor: 'pointer',
      marginBottom: 10,
      fontFamily: 'inherit'
    }
  }, say(SAY, mktMode === 'buy' ? 'exchange.placeBuy' : 'exchange.placeSell', { price: mktPrice }))), editor.done(say(SAY, 'exchange.done')), function (_BLACKSMITH_TIERS$mkt2, _WOODWORKING_TIERS$mk2, _WEAPON_TYPES$mktSubt) {
    var S = stateRef.current;
    var orders = mktOrders || [];
    var filtered = mktMode === 'orders' ? orders.filter(function (o) {
      return o.playerId === S.myId;
    }) : orders.filter(function (o) {
      return o.category === mktCategory && o.subtype === mktSubtype && o.tierKey === mktTier;
    });
    var buys = filtered.filter(function (o) {
      return o.type === 'buy';
    }).sort(function (a, b) {
      return b.price - a.price;
    });
    var sells = filtered.filter(function (o) {
      return o.type === 'sell';
    }).sort(function (a, b) {
      return a.price - b.price;
    });

    /* Auto-refresh order book when tab/filters change */
    var refreshKey = mktMode + mktCategory + mktSubtype + mktTier;
    if (S._mktLastRefresh !== refreshKey) {
      S._mktLastRefresh = refreshKey;
      /* v2.3.5191: through the action door (actions.js); a fetch of a URL held in a
         variable, which the census (action-door §7) never counted */
      (mktMode === 'orders'
        ? act('http:/api/market/my', {}, { query: 'playerId=' + encodeURIComponent(S.myId) + '&room=' + _mktRoom() })
        : act('http:/api/market/orders', {}, { query: 'category=' + mktCategory + '&subtype=' + mktSubtype + '&tier=' + mktTier + '&room=' + _mktRoom() })
      ).then(function (r) {
        return r.json();
      }).then(function (d) {
        if (d.ok) setMktOrders(d.orders);
      }).catch(function () {});
    }
    return /*#__PURE__*/React.createElement("div", { className: 'bt-market-book' }, mktMode !== 'orders' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        marginBottom: 3
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
        textTransform: 'uppercase',
        letterSpacing: '.14em',
        color: '#8D9B98',
        flex: 1
      }
    }, say(SAY, 'exchange.orderBook', { tier: ((_BLACKSMITH_TIERS$mkt2 = BLACKSMITH_TIERS[mktTier]) === null || _BLACKSMITH_TIERS$mkt2 === void 0 ? void 0 : _BLACKSMITH_TIERS$mkt2.label) || ((_WOODWORKING_TIERS$mk2 = WOODWORKING_TIERS[mktTier === null || mktTier === void 0 ? void 0 : mktTier.replace('ww_', '')]) === null || _WOODWORKING_TIERS$mk2 === void 0 ? void 0 : _WOODWORKING_TIERS$mk2.label) || mktTier, type: ((_WEAPON_TYPES$mktSubt = WEAPON_TYPES[mktSubtype]) === null || _WEAPON_TYPES$mktSubt === void 0 ? void 0 : _WEAPON_TYPES$mktSubt.label) || mktSubtype })), /*#__PURE__*/React.createElement("button", {
      'data-market-refresh': '', 'aria-label': say(SAY, 'exchange.refresh'),
      onClick: function onClick() {
        S._mktLastRefresh = null; /* force refresh */
        act('http:/api/market/orders', {}, { query: 'category=' + mktCategory + '&subtype=' + mktSubtype + '&tier=' + mktTier + '&room=' + _mktRoom() }).then(function (r) {   /* v2.3.5191: through the action door (actions.js) */
          return r.json();
        }).then(function (d) {
          if (d.ok) setMktOrders(d.orders);
        }).catch(function () {});
      },
      /* v2.3.1235: batch-3 rollout \u2014 44px hitbox floor, strong hairline
         secondary on the raised token; \uD83D\uDD04 emoji chrome replaced with a
         text glyph (no emoji in button chrome). */
      style: {
        width: 44,
        height: 44,
        borderRadius: 8,
        fontSize: 16,
        fontWeight: 700,
        border: '1px solid rgba(229,237,233,.20)',
        background: '#293B41',
        color: '#B6C1BE',
        cursor: 'pointer'
      }
    }, "\u21BB")), sells.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        fontWeight: 700 /* v2.3.1235: batch-3 rollout — header weight floor */,
        letterSpacing: '.14em',
        color: 'rgba(216,99,93,.6)' /* v2.3.1235: danger-token SELL tint (order-book semantic red) */,
        margin: '6px 0 4px'
      }
      /* v2.3.1235: batch-3 rollout — order rows move off per-row cards
         into ONE recessed well with hairline dividers (contract:
         dividers over row cards); handlers untouched (rows have none). */
    }, say(SAY, 'exchange.sellOrders')), sells.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: LS_WELL235
    }, sells.slice(0, 8).map(function (o, _ri) {
      return /*#__PURE__*/React.createElement("div", {
        key: o.id,
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 44,
          padding: '4px 8px',
          borderTop: _ri > 0 ? LS_DIV235 : 'none',
          fontSize: 12
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          color: '#D8AA58' /* v2.3.1235: batch-3 rollout — brass token */,
          fontSize: 14,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums'
        }
      }, /*#__PURE__*/React.createElement("img", {
        src: coinArtFor(o.price), /* v2.3.3734: the pile for the amount */
        alt: "",
        draggable: false,
        style: {
          width: 16,
          height: 16,
          objectFit: 'contain'
        },
        onError: function onError(e) {
          e.currentTarget.replaceWith(document.createTextNode('🪙'));
        }
      }), o.price), /*#__PURE__*/React.createElement("span", {
        style: {
          color: '#B6C1BE',
          flex: 1,
          minWidth: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, o.tierLabel, " ", o.element1 || ''), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 12, /* v2.3.1235: Checkpoint B — row meta floor 12px */
          color: '#8D9B98'
        }
      }, o.playerName), o.playerId === S.myId && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11 /* v2.3.1235: batch-3 rollout — 11px text floor */,
          fontWeight: 700,
          color: '#D8AA58'
        }
      }, say(SAY, 'exchange.you')));
    })) /* v2.3.1235: batch-3 rollout — closes the sells list well */, buys.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        fontWeight: 700 /* v2.3.1235: batch-3 rollout — header weight floor */,
        letterSpacing: '.14em',
        color: 'rgba(85,185,138,.6)' /* v2.3.1235: positive-token BUY tint (order-book semantic green) */,
        margin: '8px 0 4px'
      }
      /* v2.3.1235: batch-3 rollout — one well + dividers (see sells) */
    }, say(SAY, 'exchange.buyOrders')), buys.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: LS_WELL235
    }, buys.slice(0, 8).map(function (o, _ri) {
      return /*#__PURE__*/React.createElement("div", {
        key: o.id,
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 44,
          padding: '4px 8px',
          borderTop: _ri > 0 ? LS_DIV235 : 'none',
          fontSize: 12
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          color: '#D8AA58' /* v2.3.1235: batch-3 rollout — brass token */,
          fontSize: 14,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums'
        }
      }, /*#__PURE__*/React.createElement("img", {
        src: coinArtFor(o.price), /* v2.3.3734: the pile for the amount */
        alt: "",
        draggable: false,
        style: {
          width: 16,
          height: 16,
          objectFit: 'contain'
        },
        onError: function onError(e) {
          e.currentTarget.replaceWith(document.createTextNode('🪙'));
        }
      }), o.price), /*#__PURE__*/React.createElement("span", {
        style: {
          color: '#B6C1BE',
          flex: 1,
          minWidth: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, o.tierLabel, " ", o.element1 || ''), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 12, /* v2.3.1235: Checkpoint B — row meta floor 12px */
          color: '#8D9B98'
        }
      }, o.playerName), o.playerId === S.myId && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11 /* v2.3.1235: batch-3 rollout — 11px text floor */,
          fontWeight: 700,
          color: '#D8AA58'
        }
      }, say(SAY, 'exchange.you')));
    })) /* v2.3.1235: batch-3 rollout — closes the buys list well */, sells.length === 0 && buys.length === 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: '#8D9B98',
        fontStyle: 'italic',
        textAlign: 'center',
        padding: 10
      }
    }, say(SAY, 'exchange.noOrders'))), mktMode === 'orders' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        marginBottom: 4
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        fontWeight: 700 /* v2.3.1235: batch-3 rollout — 11/700 .14em muted headers */,
        textTransform: 'uppercase',
        letterSpacing: '.14em',
        color: '#8D9B98',
        flex: 1
      }
    }, say(SAY, 'exchange.activeOrders', { count: filtered.length })), /*#__PURE__*/React.createElement("button", {
      'data-market-refresh': '', 'aria-label': say(SAY, 'exchange.refresh'),
      onClick: function onClick() {
        S._mktLastRefresh = null;
        act('http:/api/market/my', {}, { query: 'playerId=' + encodeURIComponent(S.myId) + '&room=' + _mktRoom() }).then(function (r) {   /* v2.3.5191: through the action door (actions.js) */
          return r.json();
        }).then(function (d) {
          if (d.ok) setMktOrders(d.orders);
        }).catch(function () {});
      },
      /* v2.3.1235: batch-3 rollout \u2014 44px hitbox floor, strong hairline
         secondary on the raised token; \uD83D\uDD04 emoji chrome replaced with a
         text glyph (no emoji in button chrome). */
      style: {
        width: 44,
        height: 44,
        borderRadius: 8,
        fontSize: 16,
        fontWeight: 700,
        border: '1px solid rgba(229,237,233,.20)',
        background: '#293B41',
        color: '#B6C1BE',
        cursor: 'pointer'
      }
    }, "\u21BB")), filtered.length === 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: '#8D9B98',
        fontStyle: 'italic'
      }
      /* v2.3.1235: batch-3 rollout — my-order rows join the one-well +
         dividers pattern (contract: dividers over row cards); the
         cancel handler inside is byte-identical. */
    }, say(SAY, 'exchange.noActive')), filtered.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: LS_WELL235
    }, filtered.map(function (o, _oi) {
      var _WEAPON_TYPES$o$subty;
      var timeLeft = Math.max(0, Math.ceil((o.expires - Date.now()) / 60000));
      return /*#__PURE__*/React.createElement("div", {
        key: o.id,
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minHeight: 44,
          padding: '6px 8px',
          borderTop: _oi > 0 ? LS_DIV235 : 'none'
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11 /* v2.3.1235: batch-3 rollout — 11px floor */,
          fontWeight: 700,
          letterSpacing: '.08em',
          /* v2.3.1235: BUY/SELL order-book semantics on the approved
             positive/danger tokens */
          color: o.type === 'buy' ? '#55B98A' : '#D8635D'
        }
      }, say(SAY, o.type === 'buy' ? 'exchange.badgeBuy' : 'exchange.badgeSell')), /*#__PURE__*/React.createElement("div", {
        style: {
          flex: 1,
          minWidth: 0
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 13 /* v2.3.1235: batch-3 rollout — body size (12.5 off-scale) */,
          fontWeight: 600,
          color: '#F4F0E7',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, o.tierLabel, " ", ((_WEAPON_TYPES$o$subty = WEAPON_TYPES[o.subtype]) === null || _WEAPON_TYPES$o$subty === void 0 ? void 0 : _WEAPON_TYPES$o$subty.label) || o.subtype, " ", o.element1 ? '(' + o.element1 + ')' : ''), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12, /* v2.3.1235: Checkpoint B — row meta floor 12px */
          color: '#8D9B98',
          fontVariantNumeric: 'tabular-nums'
        }
      }, say(SAY, 'exchange.minutesLeft', { min: timeLeft }))), /*#__PURE__*/React.createElement("span", {
        /* v2.3.1232: gold-icon tabular price */
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          fontSize: 14,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          color: '#D8AA58' /* v2.3.1235: batch-3 rollout — brass token */
        }
      }, /*#__PURE__*/React.createElement("img", {
        src: coinArtFor(o.price), /* v2.3.3734: the pile for the amount */
        alt: "",
        draggable: false,
        style: {
          width: 16,
          height: 16,
          objectFit: 'contain'
        },
        onError: function onError(e) {
          e.currentTarget.replaceWith(document.createTextNode('🪙'));
        }
      }), o.price),/*#__PURE__*/React.createElement("button", {
        onClick: /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
          var res, data, _data$cancelled, _data$cancelled2, R2, _t1;
          return _regenerator().w(function (_context1) {
            while (1) switch (_context1.p = _context1.n) {
              case 0:
                _context1.p = 0;
                _context1.n = 1;
                return act('http:/api/market/cancel', {}, { query: 'id=' + o.id + '&playerId=' + encodeURIComponent(S.myId) + '&room=' + _mktRoom() });   /* v2.3.5191: through the action door (actions.js) */
              case 1:
                res = _context1.v;
                _context1.n = 2;
                return res.json();
              case 2:
                data = _context1.v;
                if (data.ok) {
                  /* v2.3.2476: the local refund that used to live here is
                     gone with its twin on /place above -- the worker returns
                     the escrow itself and the echo carries it. */
                  pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.cancelled'), 'rgba(255,255,255,.5)');
                  cue('tradeOff');   /* v2.3.3434: called off, as a trade is */
                  /* Refresh */
                  S._mktLastRefresh = null;
                  act('http:/api/market/my', {}, { query: 'playerId=' + encodeURIComponent(S.myId) + '&room=' + _mktRoom() }).then(function (r) {   /* v2.3.5191: through the action door (actions.js) */
                    return r.json();
                  }).then(function (d) {
                    if (d.ok) setMktOrders(d.orders);
                  }).catch(function () {});
                }
                _context1.n = 4;
                break;
              case 3:
                _context1.p = 3;
                _t1 = _context1.v;
                pushDmgPopup(S, S.player.x, S.player.y - 30, say(SAY, 'exchange.cancelFailed'), '#D95C54');
              case 4:
                return _context1.a(2);
            }
          }, _callee1, null, [[0, 3]]);
        })),
        /* v2.3.1235: batch-3 rollout \u2014 danger is OUTLINE only (filled
           red retired by the correction pass); 44px hitbox floor. */
        style: {
          width: 44,
          height: 44,
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 700,
          border: '1px solid #D8635D',
          background: 'transparent',
          color: '#D8635D',
          cursor: 'pointer',
          flexShrink: 0
        }
      }, "\u2715"));
    })) /* v2.3.1235: batch-3 rollout \u2014 closes the my-orders well */));
  }());
}
