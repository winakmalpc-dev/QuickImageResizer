'use server';
/**
 * @fileOverview An AI flow for enhancing and upscaling images.
 *
 * - enhanceImage - A function that takes an image and enhances it.
 * - EnhanceImageInput - The input type for the enhanceImage function.
 * - EnhanceImageOutput - The return type for the enhanceImage function.
 */

import { ai } from '@/ai/genkit';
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


const prompt = ai.definePrompt({
  name: 'enhanceImagePrompt',
  input: { schema: EnhanceImageInputSchema },
  output: { schema: z.object({ reasoning: z.string() }) }, // We don't need structured output for the reasoning, just text.
  prompt: `You are an expert photo editor. Your task is to upscale and enhance the provided image. 
  Your goal is to increase the resolution by 2x and improve the overall quality, making it sharper and more vibrant. 
  Do not crop the image or change its aspect ratio. Return only the enhanced image.
  
  Image: {{media url=photoDataUri}}`,
  config: {
    // We expect both text and an image back from the model
    responseModalities: ['TEXT', 'IMAGE'],
  },
  model: 'googleai/gemini-2.5-flash-image-preview',
});


const enhanceImageFlow = ai.defineFlow(
  {
    name: 'enhanceImageFlow',
    inputSchema: EnhanceImageInputSchema,
    outputSchema: EnhanceImageOutputSchema,
  },
  async (input) => {
    const { media, output } = await prompt(input);
    
    if (!media || !media.url) {
        throw new Error("The AI model did not return an enhanced image.");
    }
    
    // A simple way to get dimensions from a data URI without external libraries
    // This is a simplified and might not cover all edge cases, but works for base64 images.
    const getDimensions = (dataUri: string): Promise<{ width: number; height: number }> => {
        return new Promise((resolve, reject) => {
            const img = new (require('canvas').Image)();
            img.onload = () => resolve({ width: img.width, height: img.height });
            img.onerror = reject;
            img.src = dataUri;
        });
    };

    const dimensions = await getDimensions(media.url);

    return {
        enhancedImageUri: media.url,
        newWidth: dimensions.width,
        newHeight: dimensions.height
    };
  }
);

export async function enhanceImage(input: EnhanceImageInput): Promise<EnhanceImageOutput> {
  return enhanceImageFlow(input);
}
