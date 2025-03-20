"use client";
import { useState } from "react";

export default function DashboardPage() {
  const [look, setLook] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  async function createLook() {
    try {
      console.log("🔄 Creating Look...");

      const res = await fetch("/api/looker/createLook/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qid: "Eaul1USSOwzTyCHi1de3dY" }), // Use correct QID
      });

      console.log("🔹 Fetch request sent to API...");

      // Check if response is valid JSON
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        if (!res.ok) throw new Error(data.error || "Failed to create Look");
        setLook(data);
        console.log("Look Created Successfully:", data);
      } catch (jsonError) {
        console.error("API did not return JSON:", text);
        throw new Error("Unexpected response from server");
      }
    } catch (err) {
      console.error("Error Creating Look:", err);
      setError("Failed to create Look");
    }
  }

  return (
    <div>
      <h1>Looker Dashboard</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}

      <button
        onClick={createLook}
        style={{
          display: "block",
          border: "2px solid #000",
          padding: "10px 15px",
          borderRadius: "5px",
          backgroundColor: "#fff",
          cursor: "pointer",
          fontWeight: "bold",
        }}
      >
        Create Look
      </button>

      {/* Display Look Data */}
      {look && (
        <div>
          <h2>Look Created: {look.title}</h2>
          <iframe
            src={`https://lookerdev.northwell.edu/embed/looks/${look.id}`}
            width="100%"
            height="800px"
            style={{ border: "none" }}
          ></iframe>
        </div>
      )}
    </div>
  );
}
