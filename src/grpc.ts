import { createClient } from "@connectrpc/connect";
import { createGrpcWebTransport } from "@connectrpc/connect-web";
import { BranchService } from "./generated/branch_pb";
import { HealthService } from "./generated/health_pb";
import { PlaceService } from "./generated/place_pb";

const transport = createGrpcWebTransport({
  baseUrl: "http://localhost:8080",
});

export const healthClient = createClient(HealthService, transport);
export const branchClient = createClient(BranchService, transport);
export const placeClient = createClient(PlaceService, transport);
