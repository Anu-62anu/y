import { session } from '@looker/sdk';
import { LookerNodeSDK } from '@looker/sdk-node';

// Define the function to create the Looker SDK instance
export async function createLookerSDK() {
  return LookerNodeSDK.init40(); // Or init31() depending on the version you're using
}