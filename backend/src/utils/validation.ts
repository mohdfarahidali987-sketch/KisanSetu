import { z } from "zod";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{10}$/, "Mobile number must be a valid 10-digit number");

export const trimmedString = (min: number, max = 120) =>
  z.string().trim().min(min).max(max);

export const latitudeSchema = z.number().finite().min(-90).max(90);
export const longitudeSchema = z.number().finite().min(-180).max(180);

export const optionalCoordinatesShape = {
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
};

export const withPairedCoordinates = <T extends z.ZodRawShape>(
  schema: z.ZodObject<T>
) =>
  schema.refine(
    (data) => {
      const coords = data as { latitude?: number; longitude?: number };
      return (
        (coords.latitude === undefined && coords.longitude === undefined) ||
        (coords.latitude !== undefined && coords.longitude !== undefined)
      );
    },
    {
      message: "Both latitude and longitude must be provided together",
      path: ["latitude"],
    }
  );

export const validDateStringSchema = z
  .string()
  .trim()
  .min(1, "Date is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Invalid date format",
  });
