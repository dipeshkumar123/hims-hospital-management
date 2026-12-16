import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { getAuthUser, type SessionUser } from "./auth";
import type { Role } from "./constants";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

/** Require a signed-in user, optionally restricted to specific roles. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getAuthUser();
  if (!user) throw new ApiError(401, "You must be signed in to do this.");
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    throw new ApiError(403, "Your role does not have permission for this action.");
  }
  return user;
}

/** Wrap a route handler with consistent error responses. Never leaks stack traces. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) {
      return json({ error: err.message, details: err.details }, err.status);
    }
    if (err instanceof ZodError) {
      return json(
        {
          error: "Please check the highlighted fields.",
          details: err.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        },
        422
      );
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") {
        return json({ error: "A record with these details already exists." }, 409);
      }
      if (err.code === "P2025") {
        return json({ error: "The requested record was not found." }, 404);
      }
    }
    console.error("[api] Unexpected error:", err);
    return json({ error: "Something went wrong on the server. Please try again." }, 500);
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body.");
  }
}

export function parseDate(value: string, fieldName: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(422, `${fieldName} is not a valid date.`);
  }
  return date;
}

/** Start and end of a calendar day in server local time. */
export function dayRange(dateStr: string): { start: Date; end: Date } {
  const start = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(start.getTime())) throw new ApiError(422, "Invalid date filter.");
  const end = new Date(`${dateStr}T23:59:59.999`);
  return { start, end };
}
