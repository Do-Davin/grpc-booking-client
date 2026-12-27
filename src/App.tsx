import { useState } from "react";
import { healthClient } from "./grpc";
import { PlacesView } from "./places/PlacesView";

function App() {
  const [response, setResponse] = useState<{
    message: string;
    branchId: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handlePing(branchId: string) {
    setLoading(true);
    setResponse(null);
    setError("");

    try {
      const response = await healthClient.ping({ branchId });
      setResponse({ message: response.message, branchId });
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Restaurant Booking</h1>
      <h2>gRPC Communication Test</h2>

      <button disabled={loading} onClick={() => handlePing("")}>
        Ping Central
      </button>

      <button disabled={loading} onClick={() => handlePing("1")}>
        Ping Branch 1
      </button>

      <button disabled={loading} onClick={() => handlePing("2")}>
        Ping Branch 2
      </button>

      {loading && <p>Loading...</p>}
      {response && (
        <>
          <p>Response: {response.message}</p>
          <p>
            Requested destination:{" "}
            {response.branchId ? `Branch ${response.branchId}` : "Central"}
          </p>
        </>
      )}
      {error && <p>Error: {error}</p>}

      <PlacesView />
    </main>
  );
}

export default App;