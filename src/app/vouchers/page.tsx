// 'use client';
// // src/app/vouchers/page.tsx
// import { useEffect, useState } from 'react';

// export default function VouchersPage() {
//   const [looks, setLooks] = useState<any>(null);
//   const [error, setError] = useState<string | null>(null);

//   // Fetch data from the /api/looker route
//   useEffect(() => {
//     async function fetchLooks() {
//       try {
//         const response = await fetch('/api/looker'); // This hits the route.ts API endpoint
//         if (response.ok) {
//           const data = await response.json();
//           setLooks(data.data); // Set the fetched looks data
//         } else {
//           setError('Failed to fetch Looks');
//         }
//       } catch (error) {
//         setError('Error fetching Looks');
//         console.error(error);
//       }
//     }

//     fetchLooks(); // Call the function when the component mounts
//   }, []);

//   return (
//     <div>
//       <h1>Vouchers Page</h1>

//       {/* Display error if there was one */}
//       {error && <p style={{ color: 'red' }}>{error}</p>}

//       {/* If looks data is available, display it */}
//       {looks ? (
//         <div>
//           <h2>Looks Data</h2>
//           <pre>{JSON.stringify(looks, null, 2)}</pre>
//         </div>
//       ) : (
//         <p>Loading data...</p> // Show loading message while waiting for the API response
//       )}
//     </div>
//   );
// }


// page.tsx
'use client';
import { sdk } from '../api/looker/route';
import { useEffect, useState } from 'react';

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        console.log("Fetching dashboard...");
        
        // ✅ Ensure SDK is authenticated
        await sdk.authSession.login();

        // 🔹 Fetch Looker dashboard by ID (replace '1' with actual ID)
        const dashboard = await sdk.ok(sdk.dashboard('1', 'all'));
        
        setDashboardData(dashboard);
      } catch (err) {
        console.error('Error fetching dashboard:', err);
        setError('Failed to load dashboard');
      }
    }

    fetchDashboard();
  }, []);

  return (
    <div>
      <h1>Looker Dashboard</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {dashboardData ? (
        <pre>{JSON.stringify(dashboardData, null, 2)}</pre>
      ) : (
        <p>Loading...</p>
      )}
    </div>
  );
}
