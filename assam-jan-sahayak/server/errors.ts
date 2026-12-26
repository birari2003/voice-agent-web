/** An error whose message is safe to show to the citizen. */
export class ServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
  }
}

export function toServiceError(service: string, upstreamStatus: number): ServiceError {
  if (upstreamStatus === 401 || upstreamStatus === 403) {
    return new ServiceError(
      `${service} rejected the API key. Please check the key in .env.`,
      502,
      "API_KEY_ERROR",
    );
  }
  if (upstreamStatus === 429) {
    return new ServiceError(
      `${service} is busy or its quota is used up. Please wait a moment and try again.`,
      429,
      "RATE_LIMITED",
    );
  }
  return new ServiceError(
    `${service} had a temporary problem. Please try again in a moment.`,
    502,
    "UPSTREAM_ERROR",
  );
}
