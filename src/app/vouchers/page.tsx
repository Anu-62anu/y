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
"use client";
import { useEffect, useState } from "react";

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        console.log("Fetching dashboard...");

        // 🔹 Fetch dashboard data from API
        // const res = await fetch("/api/looker");
        const res = await fetch("/api/looker?id=1");
        const data = await res.json();

        if (!res.ok) throw new Error(data.error || "Failed to fetch dashboard");

        setDashboardData(data);
      } catch (err) {
        console.error("Error fetching dashboard:", err);
        setError("Failed to load dashboard");
      }
    }

    fetchDashboard();
  }, []);

//   return (
//     <div>
//       <h1>Looker Dashboard</h1>
//       {error && <p style={{ color: "red" }}>{error}</p>}
//       {dashboardData ? (
//         <pre>{JSON.stringify(dashboardData, null, 2)}</pre>
//       ) : (
//         <p>Loading...</p>
//       )}
//     </div>
//   );
return (
    <div>
      <h1>Looker Dashboard</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}

      {dashboardData ? (
        <div>
          <h2>{dashboardData.title}</h2>
          <iframe
            src={`https://lookerdev.northwell.edu/embed/dashboards/1`}
            width="100%"
            height="800px"
            style={{ border: "none" }}
          ></iframe>
        </div>
      ) : (
        <p>Loading...</p>
      )}
    </div>
  );
}
