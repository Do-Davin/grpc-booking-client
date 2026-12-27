import { useEffect, useState } from "react";
import { ConnectError } from "@connectrpc/connect";
import type { BranchResponse } from "../generated/branch_pb";
import type { PlaceResponse } from "../generated/place_pb";
import { branchClient, placeClient } from "../grpc";
import { PlaceScene } from "./PlaceScene";
import { placeKind, placeTypeLabel, seatsLabel } from "./iso";
import "./places.css";

type Result<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

/** Places result tagged with the branch it was requested for. */
interface BranchPlaces {
  branchId: number;
  result: Result<PlaceResponse[]>;
}

const LOADING = { status: "loading" } as const;

function errorMessage(error: unknown): string {
  return ConnectError.from(error).message;
}

/** Place browser: active branches and their places from the backend. */
export function PlacesView() {
  const [branches, setBranches] = useState<Result<BranchResponse[]>>(LOADING);
  const [chosenBranchId, setChosenBranchId] = useState<number | null>(null);
  const [branchPlaces, setBranchPlaces] = useState<BranchPlaces | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    branchClient
      .listBranches({}, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setBranches({ status: "ready", data: res.branches.filter((b) => b.active) });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setBranches({ status: "error", message: errorMessage(error) });
      });
    return () => controller.abort();
  }, []);

  const activeBranches = branches.status === "ready" ? branches.data : [];
  // The first active branch is the default until the user picks another.
  const branch =
    activeBranches.find((b) => b.id === chosenBranchId) ?? activeBranches[0] ?? null;
  const branchId = branch?.id ?? null;

  useEffect(() => {
    if (branchId === null) return;
    // Aborting on branch change stops a slow response for the previous
    // branch from overwriting the current one.
    const controller = new AbortController();
    placeClient
      .listPlaces({ branchId }, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setBranchPlaces({ branchId, result: { status: "ready", data: res.places } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setBranchPlaces({ branchId, result: { status: "error", message: errorMessage(error) } });
      });
    return () => controller.abort();
  }, [branchId]);

  // Only show places that were fetched for the branch currently selected.
  const places: Result<PlaceResponse[]> =
    branchPlaces && branchPlaces.branchId === branchId ? branchPlaces.result : LOADING;
  const placeList = places.status === "ready" ? places.data : [];
  const selected = placeList.find((p) => p.id === selectedId) ?? null;

  function selectBranch(id: number) {
    if (id === branchId) return;
    setChosenBranchId(id);
    setSelectedId(null);
  }

  return (
    <section className="places" aria-labelledby="places-heading">
      <header className="places-header">
        <h2 id="places-heading">Places</h2>
      </header>

      <p className="places-notice" role="note">
        Furniture, positions and dimensions are illustrative, not the actual
        restaurant layout.
      </p>

      {branches.status === "loading" && <p className="places-status">Loading branches…</p>}
      {branches.status === "error" && (
        <p className="places-status places-error" role="alert">
          Could not load branches: {branches.message}
        </p>
      )}
      {branches.status === "ready" && !branch && (
        <p className="places-status">No active branches.</p>
      )}

      {branch && (
        <>
          <div className="places-branches" role="group" aria-label="Branch">
            {activeBranches.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={b.id === branch.id}
                onClick={() => selectBranch(b.id)}
              >
                {b.name} <span className="places-branch-id">(ID {b.id})</span>
              </button>
            ))}
          </div>

          <div className="places-layout">
            <div>
              <div className="places-canvas">
                {/* Fixed-proportion stage: its size does not depend on the
                    request state, so loading never shortens the page. */}
                <div className="places-stage" aria-busy={places.status === "loading"}>
                  {places.status === "loading" && (
                    <p className="places-status">Loading places for {branch.name}…</p>
                  )}
                  {places.status === "error" && (
                    <p className="places-status places-error" role="alert">
                      Could not load places for {branch.name}: {places.message}
                    </p>
                  )}
                  {places.status === "ready" && placeList.length === 0 && (
                    <p className="places-status">No places for {branch.name}.</p>
                  )}
                  {places.status === "ready" && placeList.length > 0 && (
                    <PlaceScene
                      places={placeList}
                      selectedId={selectedId}
                      onSelect={setSelectedId}
                      label={`Isometric view of places in branch ${branch.name}`}
                    />
                  )}
                </div>
              </div>
              <p className="places-scroll-hint">
                Scroll the floor plan sideways to see all places.
              </p>
            </div>

            <aside className="places-details receipt" aria-labelledby="receipt-title">
              <header className="receipt-head">
                <h3 id="receipt-title" className="receipt-title">
                  Place details
                </h3>
              </header>

              {/* min-height keeps both states the same size (see CSS). */}
              <div className="receipt-body" aria-live="polite">
                {selected ? (
                  <>
                    <p className="receipt-indicator">
                      <span className="receipt-dot" aria-hidden="true" />
                      Selected
                    </p>
                    <p className="receipt-name">{selected.name}</p>
                    <dl className="receipt-lines">
                      <div>
                        <dt>Branch</dt>
                        <dd>
                          {branch.name} (ID {branch.id})
                        </dd>
                      </div>
                      <div>
                        <dt>Place ID</dt>
                        <dd>{selected.id}</dd>
                      </div>
                      <div>
                        <dt>Type</dt>
                        <dd>
                          <span
                            className={`swatch swatch--${placeKind(selected)}`}
                            aria-hidden="true"
                          />
                          {placeTypeLabel(selected)}
                        </dd>
                      </div>
                      <div>
                        <dt>Capacity</dt>
                        <dd>{seatsLabel(selected.capacity)}</dd>
                      </div>
                    </dl>
                  </>
                ) : (
                  <div className="receipt-empty">
                    <p className="receipt-empty-title">No place selected</p>
                    <p className="receipt-empty-hint">
                      Click a room or table on the floor plan, or press Tab
                      and Enter. Press Escape to clear.
                    </p>
                  </div>
                )}
              </div>

              <footer className="receipt-foot">
                <ul className="places-legend" aria-label="Legend">
                  <li>
                    <span className="swatch swatch--room" /> Room
                  </li>
                  <li>
                    <span className="swatch swatch--table" /> Table
                  </li>
                  <li>
                    <span className="swatch swatch--selected" /> Selected
                  </li>
                </ul>
                <p className="receipt-note">
                  Selecting a place does not make a reservation.
                </p>
              </footer>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
