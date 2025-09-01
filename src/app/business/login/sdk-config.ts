// common/sdk-config.ts
import { NodeSettings, LookerNodeSDK } from '@looker/sdk-node';
import { IApiSettings, IApiSection } from '@looker/sdk-rtl';

class EnvConfig extends NodeSettings {
  constructor(settings: IApiSettings) {
    super('', settings);
  }

  readConfig(): IApiSection {
    return {
      client_id: process.env.LOOKERSDK_CLIENT_ID!,
      client_secret: process.env.LOOKERSDK_CLIENT_SECRET!,
    };
  }
}

export const sdk = LookerNodeSDK.init40(
  new EnvConfig({
    base_url: process.env.LOOKER_EMBED_BASE_URL!,
    verify_ssl: process.env.LOOKERSDK_VERIFY_SSL === 'true',
    timeout: Number(process.env.LOOKERSDK_TIMEOUT) || 60,
  } as IApiSettings)
);

export async function authenticate() {
  try {
    const session = await sdk.authSession.login();
    console.log('Looker SDK authenticated successfully!');
  } catch (error) {
    console.error('Looker Authentication Failed:', error);
    throw error;
  }
}
