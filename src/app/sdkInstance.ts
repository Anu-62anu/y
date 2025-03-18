import { Looker40SDK } from '@looker/sdk';
import { NodeSession, NodeSettingsIniFile } from '@looker/sdk-node';

// Load settings from a .ini file (ensure looker.ini is properly configured)
const settings = new NodeSettingsIniFile('./looker.ini', 'Looker');

// Create a new session with the settings
const session = new NodeSession(settings);

// Initialize the SDK with the session
const sdk = new Looker40SDK(session);

async function getAuthUser() {
  try {
    // Authenticate and get the current user
    const authUser = await sdk.ok(sdk.me('id, first_name, last_name, email'));
    console.log('Authenticated User:', authUser);
  } catch (error) {
    console.error('Error authenticating:', error);
  }
}

// Call the function
getAuthUser();
