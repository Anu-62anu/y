"use client";
import Iframe from '../Iframe';
import { IDashboard, Looker40SDK, LookerBrowserSDK } from '@looker/sdk';
import { getDashboard } from '../utils';
import { getDashboardTile } from '../utils';
import { Looker40SDK as lookersdk}  from '@looker/sdk';
import {BrowserTransport, BrowserSession, AuthSession,IHostConnection} from '@looker/sdk-rtl';;
import { LookerExtensionSDK } from '@looker/sdk';
import * as ini from 'ini';
import { readFileSync } from 'fs';
import LookerSdk from '@looker/sdk';

//const ihostnw = new ihost
//const sdk = LookerExtensionSDK.createClient(ihostnw, Looker40SDK)

const config = ini.parse(readFileSync('./looker.ini', 'utf-8'));
const sdk = new lookersdk(new BrowserTransport(config.looker))

getDashboard(sdk, "Vouchers");

//const sdk = new LookerBrowserSDK()
//const sdk = LookerExtensionSDK.createClient("lookerdev.northwell.edu", Looker40SDK)
//const sdk = new lookersdk()

//import { LookerNodeSDK } from '@looker/sdk-node';
//const sdk = LookerNodeSDK.init40();


/*
const sdk = new lookersdk(new BrowserTransport({
  baseURL:process.envLOWER_BASE_URL || '',
  auth: async() =>{
    const response = await fetch('$process.env.LOOKER_BASE_URL}/login',{
      method:'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.LOOKER_CLIENT_ID,
        client_secret: process.env.LOOKER_CLIENT_SECRET,
    }),
  });
  const data = await response.json();
  return 'Bearer ${data.access_token}';
  },
}));

async function callAsyncFunction() {
  try {
    const result = await getDashboard(sdk, "Vouchers");
    console.log(result); 
  } catch (error) {
    console.error(error); 
  }
}



export default function Vouchers() {
  return (
    <div className="min-h-screen p-6 bg-gray-100">
      {/* Title }
      <h1 className="text-2xl font-bold text-gray-800 mb-4">Vouchers Page</h1>

      {/* Layout Container }
      <div className="flex gap-4">
        {/* Left Section (30%) }
        <div className="w-1/3 bg-white p-4 shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold mb-3">Summary</h2>
          <p className="text-gray-600">Summary details go here...</p>

          {/* Filters }
          <div className="mt-4">
            <h3 className="text-md font-semibold mb-2">Filters</h3>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Filter 1"
                className="w-full p-2 border border-gray-300 rounded-md"
              />
              <input
                type="text"
                placeholder="Filter 2"
                className="w-full p-2 border border-gray-300 rounded-md"
              />
             callAsyncFunction();
            </div>
          </div>

          {/* Add Filter Button }
          <button className="mt-4 w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition">
            Add Filter
          </button>
        </div>

        {/* Right Section (70%) }
        <div className="w-2/3 bg-white p-4 shadow-md rounded-lg border border-gray-200">
          <h2 className="text-lg font-semibold mb-3">Data Table</h2>
          <p className="text-gray-600">Table with Looker API data...</p>
          {/* Placeholder for Looker Table 
          <Iframe src="https://lookerdev.northwell.edu/embed/looks/4?qid=Eaul1USSOwzTyCHi1de3dY" width="100%" height="600" title="Looker Table" />}
        </div>
      </div>
    </div>
  );
}
*/