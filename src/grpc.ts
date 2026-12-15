import { createClient } from "@connectrpc/connect";
import { createGrpcWebTransport } from "@connectrpc/connect-web";
import { HealthService } from "./generated/booking_pb";

const transport = createGrpcWebTransport({
  baseUrl: "http://localhost:8080",
});

export const healthClient = createClient(HealthService, transport);
