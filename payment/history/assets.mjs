// Read-only decoding of genuine retired receipts. Never use for eligibility or new quotes.
import {Asset} from '@stellar/stellar-sdk';
import {issuer} from '../../smart/planner.mjs';
export const historicalAssets=i=>({USDC:new Asset('USDC',issuer),INK:new Asset('INK',i),XLM:Asset.native()});
