import { Looker40SDK } from '@looker/sdk';
import { NodeSession, NodeSettingsIniFile } from '@looker/sdk-node';

// Configure Looker settings
const settings = new NodeSettingsIniFile(process.env.LOOKERSDK_ENV || 'dev', 'looker.ini');

const session = new NodeSession(settings);
export const sdk = new Looker40SDK(session);

// Function to run Looker queries
export const runLookerQuery = async (queryId: string) => {
  try {
    const result = await sdk.ok(sdk.run_query({ query_id: queryId, result_format: 'json' }));
    return result;
  } catch (error) {
    console.error('Error running Looker query:', error);
    return null;
  }
};
