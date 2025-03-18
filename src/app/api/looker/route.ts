// import { NextApiRequest, NextApiResponse } from 'next';
// import { createLookerSDK } from '../../utils'; // Ensure this is the correct import 

// import { NextResponse } from 'next/server';

// // Named export for the GET method
// export async function GET(req: NextApiRequest, res: NextApiResponse) {
//   try {
//     // Initialize Looker SDK
//     const sdk = await createLookerSDK();
    
//     // Log the SDK instance to confirm initialization
//     console.log('Looker SDK Initialized:', sdk); 

//     // Optionally, log the Looker API version and base URL
//     console.log('Looker API Version:', sdk.versions);
//     // console.log('Looker Base URL:', sdk.base_url);

//     // Fetch all looks from Looker API (this is just for testing)
//     const looks = await sdk.ok(sdk.all_looks()); 
//     console.log('Fetched Looks:', looks); // Log the fetched data

//     // Send back the fetched looks as JSON
//     res.status(200).json({ data: looks });
//   } catch (error: unknown) {
//     if (error instanceof Error) {
//       console.error('Error fetching Looks:', error.message); 
//       res.status(500).json({ error: 'Failed to fetch Looks', details: error.message });
//     } else {
//       console.error('Unexpected error:', error); 
//       res.status(500).json({ error: 'Unexpected error occurred' });
//     }
//   }
// }


import { NextResponse } from 'next/server';
import { createLookerSDK } from '../../utils'; // Make sure the path is correct

export async function GET() {
  try {
    // Initialize the Looker SDK
    const sdk = await createLookerSDK();
    console.log('Looker SDK Initialized:', sdk);

    // Fetch all looks from Looker API
    const looks = await sdk.ok(sdk.all_looks());
    console.log('Fetched Looks:', looks); // Log the fetched looks

    // Return looks as a JSON response
    return NextResponse.json({ data: looks });
  } catch (error) {
    console.error('Error fetching Looks:', error);

    // If error occurs, return a JSON response with the error details
    return NextResponse.json({ error: 'Failed to fetch Looks', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}
