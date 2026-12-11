import { z } from "zod";

const idParamsSchema = z.object({ id: z.uuid() });

/** The `:id` of a route. Anything but a UUID is a validation error, not a database error. */
export const parseId = (params: unknown) => idParamsSchema.parse(params).id;
