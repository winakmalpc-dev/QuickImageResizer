/**
 * @fileOverview Schema and type definitions for the image enhancement AI flow.
 */
import { z } from 'genkit';

export const EnhanceImageInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of a plant, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type EnhanceImageInput = z.infer<typeof EnhanceImageInputSchema>;

export const EnhanceImageOutputSchema = z.object({
  enhancedImageUri: z.string().describe("The data URI of the new, enhanced image."),
  newWidth: z.number().describe("The new width of the enhanced image."),
  newHeight: z.number().describe("The new height of the enhanced image."),
});
export type EnhanceImageOutput = z.infer<typeof EnhanceImageOutputSchema>;
