import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: err.issues.map((issue) => ({ field: issue.path.join("."), code: issue.code })),
      },
    });
    return;
  }

  if (err instanceof SyntaxError && "status" in err && err.status === 400) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Malformed JSON",
        details: [{ code: "INVALID_JSON" }],
      },
    });
    return;
  }

  // The rest of what the body parser refuses: too large, unknown charset or encoding.
  if (err instanceof Error && "type" in err && "status" in err) {
    const status = Number(err.status);
    if (status >= 400 && status < 500) {
      res.status(status).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Unreadable request body",
          details: [{ code: "INVALID_BODY" }],
        },
      });
      return;
    }
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  req.log.error({ err }, "unhandled error");
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
};
